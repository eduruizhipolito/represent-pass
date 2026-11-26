#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, AuthorizedFunction, Events as _, Ledger as _},
    symbol_short, Env, String, Symbol,
};

struct Ctx {
    env: Env,
    admin: Address,
    client: MapaRepresentClient<'static>,
}

fn setup() -> Ctx {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let id = env.register(MapaRepresent, (admin.clone(),));
    let client = MapaRepresentClient::new(&env, &id);
    Ctx { env, admin, client }
}

fn s(env: &Env, v: &str) -> String {
    String::from_str(env, v)
}

fn sellar_ok(c: &Ctx, viajero: &Address, github: &str) {
    let e = &c.env;
    c.client.sellar(
        viajero,
        &s(e, "Ana Quispe"),
        &symbol_short!("lima"),
        &s(e, "San Isidro"),
        &s(e, "Pagos con stablecoins para mypes"),
        &s(e, github),
    );
}

fn err_de<T: core::fmt::Debug, C: core::fmt::Debug, E: TryInto<Error> + core::fmt::Debug, I: core::fmt::Debug>(
    r: Result<Result<T, C>, Result<E, I>>,
) -> Error {
    match r {
        Err(Ok(e)) => match e.try_into() {
            Ok(err) => err,
            Err(_) => panic!("error que no es del contrato"),
        },
        otro => panic!("se esperaba un error del contrato, llegó {:?}", otro),
    }
}

#[test]
fn sello_correcto() {
    let c = setup();
    c.env.ledger().set_sequence_number(1234);
    let v = Address::generate(&c.env);
    sellar_ok(&c, &v, "ana-quispe");
    // Emite el evento `sellado` (topic "sellado" + viajero).
    let eventos = c.env.events().all();
    let dbg = std::format!("{:?}", eventos);
    assert_eq!(eventos.events().len(), 1);
    assert!(dbg.contains("sellado"), "{}", dbg);

    // La firma requerida es la del viajero, sobre la función sellar.
    let auths = c.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, v);
    match &auths[0].1.function {
        AuthorizedFunction::Contract((_, f, _)) => assert_eq!(f, &Symbol::new(&c.env, "sellar")),
        _ => panic!("auth inesperada"),
    }

    let p = c.client.pass(&v).unwrap();
    assert_eq!(p.viajero, v);
    assert_eq!(p.nombre, s(&c.env, "Ana Quispe"));
    assert_eq!(p.region, symbol_short!("lima"));
    assert_eq!(p.lugar, s(&c.env, "San Isidro"));
    assert_eq!(p.github, s(&c.env, "ana-quispe"));
    assert_eq!(p.ledger, 1234);
    assert!(!p.oculto);
    assert_eq!(c.client.total(), 1);

}

#[test]
fn pass_inexistente_es_none() {
    let c = setup();
    assert_eq!(c.client.pass(&Address::generate(&c.env)), None);
    assert_eq!(c.client.total(), 0);
}

#[test]
fn auth_requerida() {
    let env = Env::default(); // sin mock_all_auths
    let admin = Address::generate(&env);
    let id = env.register(MapaRepresent, (admin,));
    let client = MapaRepresentClient::new(&env, &id);
    let v = Address::generate(&env);
    let r = client.try_sellar(
        &v,
        &s(&env, "Ana"),
        &symbol_short!("lima"),
        &s(&env, "Miraflores"),
        &s(&env, "Idea"),
        &s(&env, "ana"),
    );
    assert!(r.is_err(), "sellar sin firma debe fallar");
    assert_eq!(client.total(), 0);
}

#[test]
fn doble_sello_por_direccion_rechazado() {
    let c = setup();
    let v = Address::generate(&c.env);
    sellar_ok(&c, &v, "ana");
    let e = &c.env;
    let r = c.client.try_sellar(
        &v,
        &s(e, "Ana otra vez"),
        &symbol_short!("cusco"),
        &s(e, "Cusco"),
        &s(e, "Otra idea"),
        &s(e, "ana-2"),
    );
    assert_eq!(err_de(r), Error::YaSellado);
    assert_eq!(c.client.total(), 1);
}

#[test]
fn doble_sello_por_github_rechazado() {
    let c = setup();
    sellar_ok(&c, &Address::generate(&c.env), "ana");
    let otra = Address::generate(&c.env);
    let e = &c.env;
    let r = c.client.try_sellar(
        &otra,
        &s(e, "Ana"),
        &symbol_short!("lima"),
        &s(e, "Lince"),
        &s(e, "Idea"),
        &s(e, "ana"),
    );
    assert_eq!(err_de(r), Error::GithubYaUsado);
    assert_eq!(c.client.total(), 1);
}

#[test]
fn longitudes() {
    let c = setup();
    let e = &c.env;
    let lima = symbol_short!("lima");
    let v = Address::generate(e);
    let largo = |n: usize| s(e, &"a".repeat(n));

    let casos: [(String, String, String, String, Error); 7] = [
        (s(e, ""), s(e, "Lima"), s(e, "Idea"), s(e, "u1"), Error::NombreInvalido),
        (largo(33), s(e, "Lima"), s(e, "Idea"), s(e, "u1"), Error::NombreInvalido),
        (s(e, "Ana"), s(e, ""), s(e, "Idea"), s(e, "u1"), Error::LugarInvalido),
        (s(e, "Ana"), largo(33), s(e, "Idea"), s(e, "u1"), Error::LugarInvalido),
        (s(e, "Ana"), s(e, "Lima"), s(e, ""), s(e, "u1"), Error::IdeaInvalida),
        (s(e, "Ana"), s(e, "Lima"), largo(121), s(e, "u1"), Error::IdeaInvalida),
        (s(e, "Ana"), s(e, "Lima"), s(e, "Idea"), largo(40), Error::GithubInvalido),
    ];
    for (nombre, lugar, idea, gh, esperado) in casos.iter() {
        let r = c.client.try_sellar(&v, nombre, &lima, lugar, idea, gh);
        assert_eq!(err_de(r), *esperado);
    }

    // GitHub: mayúsculas, espacios y guiones al borde no valen.
    for gh in ["Ana", "ana quispe", "-ana", "ana-", "ana_q", ""] {
        let r = c
            .client
            .try_sellar(&v, &s(e, "Ana"), &lima, &s(e, "Lima"), &s(e, "Idea"), &s(e, gh));
        assert_eq!(err_de(r), Error::GithubInvalido, "github {:?}", gh);
    }

    // Los máximos exactos sí pasan, y las tildes/ñ cuentan como 1 carácter.
    let nombre_tildes = s(e, &"ñ".repeat(32));
    c.client.sellar(
        &v,
        &nombre_tildes,
        &lima,
        &s(e, &"á".repeat(32)),
        &s(e, &"é".repeat(120)),
        &s(e, &"a".repeat(39)),
    );
    assert_eq!(c.client.total(), 1);
}

#[test]
fn region_invalida() {
    let c = setup();
    let e = &c.env;
    let v = Address::generate(e);
    for r in ["narnia", "Lima", "lima_norte"] {
        let res = c.client.try_sellar(
            &v,
            &s(e, "Ana"),
            &Symbol::new(e, r),
            &s(e, "Lima"),
            &s(e, "Idea"),
            &s(e, "ana"),
        );
        assert_eq!(err_de(res), Error::RegionInvalida, "region {}", r);
    }
    // Todas las regiones de la lista son válidas.
    for (i, r) in REGIONES.iter().enumerate() {
        let gh = std::format!("user{}", i);
        c.client.sellar(
            &Address::generate(e),
            &s(e, "Ana"),
            &Symbol::new(e, r),
            &s(e, "Lugar"),
            &s(e, "Idea"),
            &s(e, &gh),
        );
    }
    assert_eq!(c.client.total(), REGIONES.len() as u32);
}

#[test]
fn paginacion() {
    let c = setup();
    let mut cuentas = std::vec::Vec::new();
    for i in 0..7 {
        let v = Address::generate(&c.env);
        sellar_ok(&c, &v, &std::format!("dev{}", i));
        cuentas.push(v);
    }
    assert_eq!(c.client.total(), 7);

    let p1 = c.client.passes(&0, &3);
    let p2 = c.client.passes(&3, &3);
    let p3 = c.client.passes(&6, &3);
    let p4 = c.client.passes(&7, &3);
    assert_eq!((p1.len(), p2.len(), p3.len(), p4.len()), (3, 3, 1, 0));
    // Orden de sello.
    let todos: std::vec::Vec<Pass> = p1.iter().chain(p2.iter()).chain(p3.iter()).collect();
    for (i, p) in todos.iter().enumerate() {
        assert_eq!(p.viajero, cuentas[i]);
        assert_eq!(p.github, s(&c.env, &std::format!("dev{}", i)));
    }
    // límite recortado a 50 y desde fuera de rango no revienta.
    assert_eq!(c.client.passes(&0, &1000).len(), 7);
    assert_eq!(c.client.passes(&u32::MAX, &10).len(), 0);
}

#[test]
fn ocultar_solo_admin() {
    let c = setup();
    let v = Address::generate(&c.env);
    sellar_ok(&c, &v, "ana");

    // Otro usuario no puede ocultar.
    let intruso = Address::generate(&c.env);
    let r = c.client.try_ocultar(&intruso, &v, &true);
    assert_eq!(err_de(r), Error::NoAutorizado);
    assert!(!c.client.pass(&v).unwrap().oculto);

    // El admin sí, y queda registrada la firma del admin.
    c.client.ocultar(&c.admin, &v, &true);
    assert_eq!(c.env.auths()[0].0, c.admin);
    let p = c.client.pass(&v).unwrap();
    assert!(p.oculto);
    assert_eq!(c.client.passes(&0, &10).get(0).unwrap().oculto, true);
    assert_eq!(c.client.total(), 1, "ocultar no borra");

    c.client.ocultar(&c.admin, &v, &false);
    assert!(!c.client.pass(&v).unwrap().oculto);

    // Cuenta sin pass.
    let r = c.client.try_ocultar(&c.admin, &Address::generate(&c.env), &true);
    assert_eq!(err_de(r), Error::PassNoExiste);
}

#[test]
fn ocultar_requiere_firma_del_admin() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let id = env.register(MapaRepresent, (admin.clone(),));
    let client = MapaRepresentClient::new(&env, &id);
    let v = Address::generate(&env);
    env.mock_all_auths();
    client.sellar(
        &v,
        &s(&env, "Ana"),
        &symbol_short!("lima"),
        &s(&env, "Lima"),
        &s(&env, "Idea"),
        &s(&env, "ana"),
    );
    env.set_auths(&[]); // sin firmas
    assert!(client.try_ocultar(&admin, &v, &true).is_err());
    assert!(!client.pass(&v).unwrap().oculto);
}
