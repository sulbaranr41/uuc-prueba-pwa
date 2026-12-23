import { comprobarConfiguracionIntegracionUUC } from "./integracion-preflight.js";
import { comprobarSaludPublicaUUC } from "./salud-publica.mjs";

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

/*
 * Universo de Unos y Ceros
 * Módulo de autenticación Firebase
 * Versión de preparación 1.0
 *
 * No contiene contraseñas ni tokens.
 * La autenticación permanece desactivada.
 */

const UUC_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBFTNMx0bmf5Le6a-4bIsFF0hhZMOdwsts",
  authDomain: "club-de-los-mil-uuc.firebaseapp.com",
  projectId: "club-de-los-mil-uuc",
  appId: "1:1048520047438:web:da2d3ec5f8a3f61ecf7c1f"
};

const UUC_AUTH_CONFIG = {
  habilitada: false,
  requiereValidacionServidor: true,
  permiteRegistroDesdeApp: false
};

export function obtenerEstadoAutenticacionUUC() {
  return {
    configuracionPreparada: Boolean(
      UUC_FIREBASE_CONFIG.apiKey &&
      UUC_FIREBASE_CONFIG.appId
    ),
    autenticacionHabilitada:
      UUC_AUTH_CONFIG.habilitada,
    registroDesdeApp:
      UUC_AUTH_CONFIG.permiteRegistroDesdeApp
  };
}

const firebaseAppUUC = initializeApp(UUC_FIREBASE_CONFIG);
const firebaseAuthUUC = getAuth(firebaseAppUUC);

/*
 * Puente HTTPS de Universo de Unos y Ceros
 * La autenticación y las consultas privadas
 * permanecen desactivadas.
 */

const UUC_API_URL =
  "https://uuc-puente-seguro.sulbaranr41.workers.dev";

export async function verificarPuenteUUC() {
  const diagnostico = comprobarConfiguracionIntegracionUUC({
    firebase: UUC_FIREBASE_CONFIG,
    puente: { url: UUC_API_URL },
    permisos: {
      requiereValidacionServidor: UUC_AUTH_CONFIG.requiereValidacionServidor,
      permiteRegistroDesdeApp: UUC_AUTH_CONFIG.permiteRegistroDesdeApp,
      accesoPrivadoHabilitado: false,
      pagosHabilitados: false,
      modoPruebaPublica: true
    }
  });
  if (!diagnostico.permiteConexionExterna) {
    throw new Error("La configuración de integración no superó la revisión local.");
  }

  return comprobarSaludPublicaUUC(UUC_API_URL);
}


/*
 * CHAT 2 / B08: preparación real de SDK; no activar hasta validar backend.
 * No se expone usuario, UID, correo, token ni rol a la interfaz.
 * La identidad verificada no es autorización de membresía.
 */
function exigirAutenticacionHabilitadaUUC() {
  if (!UUC_AUTH_CONFIG.habilitada) throw new Error("AUTENTICACION_NO_HABILITADA");
}

async function validarIdentidadSesionUUC() {
  const usuario = firebaseAuthUUC.currentUser;
  if (!usuario) return { identidad: "sin_sesion", membresia: "no_validada", accesoPrivado: false };
  try {
    const idToken = await usuario.getIdToken();
    const respuesta = await fetch(UUC_API_URL + "/auth/check", {
      method: "POST",
      headers: { Authorization: "Bearer " + idToken },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000)
    });
    if (!respuesta.ok) throw new Error("IDENTIDAD_NO_VALIDADA");
    const estado = await respuesta.json();
    if (estado?.ok !== true || estado.identidad !== "verificada" ||
        estado.membresia !== "no_validada" || estado.accesoPrivado !== false ||
        firebaseAuthUUC.currentUser !== usuario) throw new Error("IDENTIDAD_NO_VALIDADA");
    return { identidad: "verificada", membresia: "no_validada", accesoPrivado: false };
  } catch {
    await signOut(firebaseAuthUUC);
    throw new Error("IDENTIDAD_NO_VALIDADA");
  }
}

export async function iniciarSesionUUC(correo, contrasena, recordar = false) {
  exigirAutenticacionHabilitadaUUC();
  try {
    await setPersistence(firebaseAuthUUC, recordar === true ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(firebaseAuthUUC, correo, contrasena);
    return await validarIdentidadSesionUUC();
  } catch {
    await signOut(firebaseAuthUUC);
    throw new Error("INICIO_DE_SESION_NO_VALIDADO");
  }
}

export async function restaurarSesionUUC() {
  exigirAutenticacionHabilitadaUUC();
  await firebaseAuthUUC.authStateReady();
  return validarIdentidadSesionUUC();
}

export async function cerrarSesionUUC() {
  await signOut(firebaseAuthUUC);
  return { identidad: "sin_sesion", membresia: "no_validada", accesoPrivado: false };
}

export async function recuperarContrasenaUUC(correo) {
  exigirAutenticacionHabilitadaUUC();
  try {
    await sendPasswordResetEmail(firebaseAuthUUC, correo);
    return { mensaje: "Si existe una cuenta para ese correo, recibiras instrucciones." };
  } catch (error) {
    if (error?.code === "auth/user-not-found") return { mensaje: "Si existe una cuenta para ese correo, recibiras instrucciones." };
    throw new Error("RECUPERACION_NO_DISPONIBLE");
  }
}
