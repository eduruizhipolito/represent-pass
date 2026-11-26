#![no_std]
//! Contrato `mapa_represent`: cada asistente "sella" su pass y aparece en el mapa de Perú.
//!
//! - Escribir (`sellar`, `ocultar`) requiere firma.
//! - Leer (`pass`, `passes`, `total`) es gratis vía simulación.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    Env, String, Symbol, Vec,
};

pub const MAX_NOMBRE: u32 = 32;
pub const MAX_LUGAR: u32 = 32;
pub const MAX_IDEA: u32 = 120;
pub const MAX_GITHUB: u32 = 39;
pub const MAX_PAGINA: u32 = 50;

/// Lista fija de regiones válidas (ver docs/regiones.md).
pub const REGIONES: [&str; 26] = [
    "amazonas",
    "ancash",
    "apurimac",
    "arequipa",
    "ayacucho",
    "cajamarca",
    "callao",
    "cusco",
    "huancavelica",
    "huanuco",
    "ica",
    "junin",
    "la_libertad",
    "lambayeque",
    "lima",
    "loreto",
    "madre_de_dios",
    "moquegua",
    "pasco",
    "piura",
    "puno",
    "san_martin",
    "tacna",
    "tumbes",
    "ucayali",
    "extranjero",
];

// ~30 días en ledgers de 5 s. Suficiente para el evento y la revisión posterior.
const TTL_UMBRAL: u32 = 100_000;
const TTL_EXTENDER: u32 = 518_400;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pass {
    pub viajero: Address,
    pub nombre: String,
    pub region: Symbol,
    pub lugar: String,
    pub idea: String,
    pub github: String,
    pub ledger: u32,
    pub oculto: bool,
}

// Claves deterministas: cada sello toca SIEMPRE las mismas claves (su dirección,
// su usuario de GitHub y la lista de orden), aunque muchos sellen en el mismo ledger.
// Así dos transacciones simultáneas nunca se pisan el footprint.
#[contracttype]
#[derive(Clone)]
enum Clave {
    Admin,
    /// Direcciones en orden de sello.
    Orden,
    /// Dirección -> Pass
    Pass(Address),
    /// Usuario de GitHub (minúsculas) -> dirección
    Github(String),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// Esta cuenta ya selló su pass.
    YaSellado = 1,
    /// Ese usuario de GitHub ya selló un pass.
    GithubYaUsado = 2,
    /// El nombre debe tener entre 1 y 32 caracteres.
    NombreInvalido = 3,
    /// El lugar debe tener entre 1 y 32 caracteres.
    LugarInvalido = 4,
    /// La idea debe tener entre 1 y 120 caracteres.
    IdeaInvalida = 5,
    /// Usuario de GitHub inválido (1-39, minúsculas, números y guiones).
    GithubInvalido = 6,
    /// La región no está en la lista de docs/regiones.md.
    RegionInvalida = 7,
    /// Solo el admin puede hacer esto.
    NoAutorizado = 8,
    /// No existe un pass para esa cuenta.
    PassNoExiste = 9,
}

#[contractevent(topics = ["sellado"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sellado {
    #[topic]
    pub viajero: Address,
    pub github: String,
    pub region: Symbol,
    pub indice: u32,
}

#[contract]
pub struct MapaRepresent;

/// Cuenta caracteres UTF-8 (no bytes), para que "ñ" o "á" cuenten como 1.
fn largo_en_caracteres(s: &String, max_caracteres: u32) -> Option<u32> {
    let bytes = s.len();
    if bytes > max_caracteres * 4 {
        return None;
    }
    let mut buf = [0u8; 480]; // 120 caracteres * 4 bytes
    let n = bytes as usize;
    s.copy_into_slice(&mut buf[..n]);
    let mut chars = 0u32;
    for b in &buf[..n] {
        if (b & 0xC0) != 0x80 {
            chars += 1;
        }
    }
    Some(chars)
}

fn validar_texto(env: &Env, s: &String, max: u32, err: Error) {
    match largo_en_caracteres(s, max) {
        Some(n) if n >= 1 && n <= max => {}
        _ => panic_with_error!(env, err),
    }
}

fn validar_github(env: &Env, g: &String) {
    let n = g.len();
    if n == 0 || n > MAX_GITHUB {
        panic_with_error!(env, Error::GithubInvalido);
    }
    let mut buf = [0u8; MAX_GITHUB as usize];
    g.copy_into_slice(&mut buf[..n as usize]);
    let s = &buf[..n as usize];
    if s[0] == b'-' || s[s.len() - 1] == b'-' {
        panic_with_error!(env, Error::GithubInvalido);
    }
    for b in s {
        let ok = b.is_ascii_lowercase() || b.is_ascii_digit() || *b == b'-';
        if !ok {
            panic_with_error!(env, Error::GithubInvalido);
        }
    }
}

fn validar_region(env: &Env, region: &Symbol) {
    for r in REGIONES.iter() {
        if *region == Symbol::new(env, r) {
            return;
        }
    }
    panic_with_error!(env, Error::RegionInvalida);
}

fn extender(env: &Env, clave: &Clave) {
    env.storage()
        .persistent()
        .extend_ttl(clave, TTL_UMBRAL, TTL_EXTENDER);
}

fn orden(env: &Env) -> Vec<Address> {
    env.storage()
        .persistent()
        .get(&Clave::Orden)
        .unwrap_or(Vec::new(env))
}

#[contractimpl]
impl MapaRepresent {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&Clave::Admin, &admin);
        env.storage()
            .instance()
            .extend_ttl(TTL_UMBRAL, TTL_EXTENDER);
    }

    /// Escritura: sella el pass del viajero. Requiere su firma.
    pub fn sellar(
        env: Env,
        viajero: Address,
        nombre: String,
        region: Symbol,
        lugar: String,
        idea: String,
        github: String,
    ) {
        viajero.require_auth();

        validar_texto(&env, &nombre, MAX_NOMBRE, Error::NombreInvalido);
        validar_texto(&env, &lugar, MAX_LUGAR, Error::LugarInvalido);
        validar_texto(&env, &idea, MAX_IDEA, Error::IdeaInvalida);
        validar_github(&env, &github);
        validar_region(&env, &region);

        let st = env.storage().persistent();
        let clave_pass = Clave::Pass(viajero.clone());
        if st.has(&clave_pass) {
            panic_with_error!(&env, Error::YaSellado);
        }
        let clave_github = Clave::Github(github.clone());
        if st.has(&clave_github) {
            panic_with_error!(&env, Error::GithubYaUsado);
        }

        let mut lista = orden(&env);
        let indice = lista.len();
        lista.push_back(viajero.clone());
        let pass = Pass {
            viajero: viajero.clone(),
            nombre,
            region: region.clone(),
            lugar,
            idea,
            github: github.clone(),
            ledger: env.ledger().sequence(),
            oculto: false,
        };
        st.set(&clave_pass, &pass);
        st.set(&clave_github, &viajero);
        st.set(&Clave::Orden, &lista);
        extender(&env, &clave_pass);
        extender(&env, &clave_github);
        extender(&env, &Clave::Orden);
        env.storage()
            .instance()
            .extend_ttl(TTL_UMBRAL, TTL_EXTENDER);

        Sellado {
            viajero,
            github,
            region,
            indice,
        }
        .publish(&env);
    }

    /// Lectura: el pass de una cuenta, si existe.
    pub fn pass(env: Env, viajero: Address) -> Option<Pass> {
        env.storage().persistent().get(&Clave::Pass(viajero))
    }

    /// Lectura paginada, en orden de sello. `limite` se recorta a 50.
    pub fn passes(env: Env, desde: u32, limite: u32) -> Vec<Pass> {
        let lista = orden(&env);
        let limite = if limite > MAX_PAGINA { MAX_PAGINA } else { limite };
        let hasta = desde.saturating_add(limite).min(lista.len());
        let st = env.storage().persistent();
        let mut out = Vec::new(&env);
        let mut i = desde;
        while i < hasta {
            if let Some(p) = st.get::<Clave, Pass>(&Clave::Pass(lista.get_unchecked(i))) {
                out.push_back(p);
            }
            i += 1;
        }
        out
    }

    /// Lectura: cuántos passes se han sellado (incluye ocultos).
    pub fn total(env: Env) -> u32 {
        orden(&env).len()
    }

    /// Solo admin: oculta o muestra un pass en la pantalla pública. No borra el registro.
    pub fn ocultar(env: Env, admin: Address, viajero: Address, oculto: bool) {
        admin.require_auth();
        let guardado: Address = env.storage().instance().get(&Clave::Admin).unwrap();
        if admin != guardado {
            panic_with_error!(&env, Error::NoAutorizado);
        }
        let st = env.storage().persistent();
        let clave_pass = Clave::Pass(viajero);
        let mut pass: Pass = match st.get(&clave_pass) {
            Some(p) => p,
            None => panic_with_error!(&env, Error::PassNoExiste),
        };
        pass.oculto = oculto;
        st.set(&clave_pass, &pass);
        extender(&env, &clave_pass);
    }

    /// Lectura: dirección del admin.
    pub fn admin(env: Env) -> Address {
        env.storage().instance().get(&Clave::Admin).unwrap()
    }
}

#[cfg(test)]
mod test;
