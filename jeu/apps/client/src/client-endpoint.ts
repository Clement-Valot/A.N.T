export type ClientEndpoint={isolated:false}|{isolated:true;url:string};
export function clientEndpoint(env:Readonly<Record<string,unknown>>):ClientEndpoint {
  const enabled=env.VITE_ANT_ISOLATED,endpoint=env.VITE_ANT_ISOLATED_WS_URL;
  if(enabled===undefined&&endpoint===undefined)return {isolated:false};
  if(enabled!=="1"||typeof endpoint!=="string"||!endpoint)throw new Error("EXPLICIT_ISOLATED_ENDPOINT_REQUIRED");
  const url=new URL(endpoint),port=Number(url.port);
  if(url.protocol!=="ws:"||url.hostname!=="127.0.0.1"||url.pathname!=="/ws"||url.search||url.hash||url.username||url.password||!Number.isInteger(port)||port<1024||port>65535||[3000,3001,5173,5432].includes(port))throw new Error("NON_ISOLATED_WS_ENDPOINT");
  return {isolated:true,url:url.href};
}
export function websocketEndpoint(config:ClientEndpoint,historicalPort:3000|3001):string {
  if(config.isolated)return config.url;
  if(historicalPort!==3000&&historicalPort!==3001)throw new Error("INVALID_HISTORICAL_PORT");
  return `ws://127.0.0.1:${historicalPort}/ws`;
}
