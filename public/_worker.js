export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      const language = (request.headers.get("accept-language") || "").split(",")[0].toLowerCase().startsWith("ar") ? "ar" : "en";
      url.pathname = "/" + language;
      return Response.redirect(url.toString(), 302);
    }
    return env.ASSETS.fetch(request);
  },
};
