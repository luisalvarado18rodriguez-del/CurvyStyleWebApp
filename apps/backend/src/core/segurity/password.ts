/**
 * Genera una contraseña aleatoria de la longitud especificada.
 */
export const generarContrasena = (longitud: number): string => {
    const caracteres = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let contraseña = "";

    for (let i = 0; i < longitud; i++) {
        const indice = Math.floor(Math.random() * caracteres.length);
        contraseña += caracteres.charAt(indice);
    }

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
