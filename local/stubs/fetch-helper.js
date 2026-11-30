// Performs one HTTP request for the synchronous UrlFetchApp stub (LIVE_NETWORK=1 only).
// Reads {url, options} on stdin, writes {code, text, headers} to stdout.
let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", async () => {
  try {
    const { url, options } = JSON.parse(input);
    const headers = Object.assign({}, (options && options.headers) || {});
    if (options && options.contentType) headers["Content-Type"] = options.contentType;
    const res = await fetch(url, {
      method: (options && options.method ? options.method : "get").toUpperCase(),
      headers,
      body: options ? options.payload : undefined,
      signal: AbortSignal.timeout((options && options.timeoutMs) || 15000)
    });
    const text = await res.text();
    process.stdout.write(JSON.stringify({ code: res.status, text: text, headers: {} }));
  } catch (err) {
    process.stdout.write(JSON.stringify({ code: 500, text: JSON.stringify({ error: err.message }), headers: {} }));
  }
});
