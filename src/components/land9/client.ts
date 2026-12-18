export const api = "/api/land";
export async function send9<T>(input: object, file?: File): Promise<T> {
  const body = new FormData();
  body.set("payload", JSON.stringify(input));
  if (file?.size) body.set("file", file);
  const r = await fetch(api, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(65000),
  });
  if (!r.ok) throw Error("Check the details, access and latest version.");
  return r.json();
}
