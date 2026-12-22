/** Réponse de redirection après un POST (303 : le navigateur repasse en GET). */
export function seeOther(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location } });
}
