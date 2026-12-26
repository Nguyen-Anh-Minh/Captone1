/** Same origin by default: Next forwards /api/v1 to Core, and the httpOnly refresh cookie is only sent to the web's own origin. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';
