export const API_URL = import.meta.env.VITE_APP_API_BACKEND_URL;

const AUTH_EVENT = "anonmes-auth-change";

export function getToken() {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

export function setToken(token, remember = true) {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
  if (remember) {
    localStorage.setItem("token", token);
  } else {
    sessionStorage.setItem("token", token);
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearToken() {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function subscribeAuthChange(listener) {
  window.addEventListener(AUTH_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(AUTH_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}
