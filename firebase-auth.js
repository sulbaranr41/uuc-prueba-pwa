import { comprobarConfiguracionIntegracionUUC } from "./integracion-preflight.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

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

  const respuesta = await fetch(
    `${UUC_API_URL}/health`,
    {
      method: "GET",
      cache: "no-store"
    }
  );

  if (!respuesta.ok) {
    throw new Error(
      "No se pudo verificar el puente seguro."
    );
  }

  const datos = await respuesta.json();

  if (
    datos.ok !== true ||
    datos.datosPrivados !== "bloqueados"
  ) {
    throw new Error(
      "El puente no está en modo seguro."
    );
  }

  return {
    conectado: true,
    estado: datos.estado,
    autenticacion: datos.autenticacion
  };
}
