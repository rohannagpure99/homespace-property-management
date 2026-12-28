const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8080";

export async function adminRequest(path, options = {}) {
  const response = await fetch(apiBase + "/api/users" + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + localStorage.getItem("token"),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || result?.detail || "Request failed (" + response.status + ").");
  return result;
}
