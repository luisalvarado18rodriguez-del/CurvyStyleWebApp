const CARACTERES =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
export const LONGITUD_MINIMA = 8;

// Índice uniforme en [0, max) con el generador criptográfico; descarta los
// valores del final del rango para no favorecer ningún carácter.
function indiceAleatorio(max: number): number {
  const limite = Math.floor(0x1_0000_0000 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limite);
  return buffer[0] % max;
}

/**
 * Genera una contraseña aleatoria de la longitud especificada (mínimo 8).
 */
export const generarContrasena = (longitud: number): string => {
  const largo = Math.max(longitud, LONGITUD_MINIMA);
  let contraseña = "";
  for (let i = 0; i < largo; i++)
    contraseña += CARACTERES.charAt(indiceAleatorio(CARACTERES.length));
  return contraseña;
};

/**
 * Verifica si la contraseña es "fácil de decir" (alterna vocales y consonantes básico)
 */
export const esFacilDeDecir = (contraseña: string): boolean => {
  const consonantes = /[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/;
  const vocales = /[aeiouAEIOU]/;

  return consonantes.test(contraseña) && vocales.test(contraseña);
};

/**
 * Genera una contraseña aleatoria que sea fácil de decir.
 */
export const generarContrasenaFacilDeDecir = (longitud: number): string => {
  let contraseña = "";
  let intentos = 0;

  do {
    contraseña = generarContrasena(longitud);
    intentos++;
  } while (!esFacilDeDecir(contraseña) && intentos < 100);

  return contraseña;
};
