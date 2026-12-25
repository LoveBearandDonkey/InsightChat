/* Address display shared by the VS Code webviews and the desktop browser. */
window.MS_WEBVIEW_ADDRESS = function webviewAddress(source) {
  if (!source) return { address: '', displayAddress: '' };
  const { href: address, hostname, port, pathname, search } = new URL(source, document.baseURI);
  const hostParts = hostname.split('.');
  const pathOnly = hostParts.length === 1 || hostParts.at(-1) === 'localhost' || /^\d+(?:\.\d+){3}$/.test(hostname);
  const displayHost = hostParts.slice(hostParts.length > 2 ? 1 : 0).join('.');
  const displayPort = port ? ':' + port : '';
  let displayAddress = (pathOnly ? pathname.replace(/^\//, '') : displayHost + displayPort + pathname) + search;
  try { displayAddress = decodeURI(displayAddress); } catch {}
  return { address, displayAddress };
};
