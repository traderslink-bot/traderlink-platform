// @vitest-environment node
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({cache:new Map<string,Promise<unknown>>()}));
vi.mock('next/cache',()=>({unstable_cache:(read:()=>Promise<unknown>,keys:string[])=>()=>{const key=JSON.stringify(keys);let value=state.cache.get(key);if(!value){value=read();state.cache.set(key,value);}return value;}}));
import {readCompanyData,readCompanyProfileHistory,readCompanyRecords} from '@/src/lib/news/company-data-gateway';
import {encodeCompanyData} from '../company-data-wire.mjs';
beforeEach(()=>{state.cache.clear();vi.stubEnv('NODE_ENV','production');vi.stubEnv('TRADERLINK_COMPANY_DATA_GATEWAY_URL','https://gateway.example/private/company-data');vi.stubEnv('TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN','fixture-only-token');});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe('Company gateway consumer compatibility',()=>{
 it('keeps the default legacy URL and cached result unchanged',async()=>{const profile={ticker:'SHFS',floatingShare:.96};const transport=vi.fn<typeof fetch>(async()=>Response.json(profile));vi.stubGlobal('fetch',transport);expect(await readCompanyData('profile','SHFS')).toEqual(profile);expect(await readCompanyData('profile','SHFS')).toEqual(profile);expect(transport).toHaveBeenCalledOnce();expect(String(transport.mock.calls[0][0])).toBe('https://gateway.example/private/company-data?kind=profile&key=SHFS');});
 it('uses neutral routes and decodes profile values while sending only the private gateway bearer',async()=>{vi.stubEnv('TRADERLINK_COMPANY_GATEWAY_CONTRACT','traderslink.company.1');const profile={ticker:'SHFS',floatingShare:.96,finnhubIndustry:'Financial services'};const transport=vi.fn<typeof fetch>(async()=>Response.json(encodeCompanyData('profile',profile)));vi.stubGlobal('fetch',transport);expect(await readCompanyData('profile','SHFS')).toEqual(profile);expect(String(transport.mock.calls[0][0])).toBe('https://gateway.example/private/traderslink/v1/company/issuer-identity?id=SHFS');expect(transport.mock.calls[0][1]?.headers).toEqual({Authorization:'Bearer fixture-only-token'});expect(await readCompanyData('profile','SHFS')).toEqual(profile);expect(transport).toHaveBeenCalledOnce();});
 it('does not fork the cache or trigger another provider request solely for the transport version',async()=>{const data={ticker:'SHFS',floatingShare:.96};const transport=vi.fn<typeof fetch>(async()=>Response.json(data));vi.stubGlobal('fetch',transport);expect(await readCompanyData('profile','SHFS')).toEqual(data);vi.stubEnv('TRADERLINK_COMPANY_GATEWAY_CONTRACT','traderslink.company.1');expect(await readCompanyData('profile','SHFS')).toEqual(data);expect(transport).toHaveBeenCalledOnce();});
 it('contains failed and wrong-contract responses without exposing upstream error text',async()=>{vi.stubEnv('TRADERLINK_COMPANY_GATEWAY_CONTRACT','traderslink.company.1');vi.stubGlobal('fetch',vi.fn(async()=>Response.json({schema:'unknown',error:'finnhub private metadata'})));expect(await readCompanyData('profile','SHFS')).toBeNull();});
 it('reads profile history with the edition cutoff and pinned revision',async()=>{
  const saved={symbol:'AAPL',revision:14,current:null,observations:[]};
  const transport=vi.fn<typeof fetch>(async()=>Response.json(saved));
  vi.stubGlobal('fetch',transport);
  expect(await readCompanyProfileHistory('AAPL',{asOf:1795870800000,revision:14,limit:3})).toEqual(saved);
  expect(transport).toHaveBeenCalledOnce();
  const [url,options]=transport.mock.calls[0];
  expect(String(url)).toBe('https://gateway.example/private/traderslink/v1/company/profile-history?symbol=AAPL&asOf=1795870800000&revision=14&limit=3');
  expect(options).toMatchObject({cache:'no-store',headers:{Authorization:'Bearer fixture-only-token'}});
 });
 it('keeps Company Details readable during a gateway rollout',async()=>{
  const urls:string[]=[];
  const snapshot={revision:10,companies:[{symbol:'SHFS'}]};
  const transport=vi.fn<typeof fetch>(async input=>{
   urls.push(String(input));
   return new URL(String(input)).searchParams.has('listing') ? new Response(null,{status:400}) : Response.json(snapshot);
  });
  vi.stubGlobal('fetch',transport);
  expect(await readCompanyRecords(['SHFS'],{listingEvidence:true})).toEqual(snapshot);
  expect(urls.map(url=>new URL(url).search)).toEqual(['?symbol=SHFS&listing=1','?symbol=SHFS']);
 });
});
