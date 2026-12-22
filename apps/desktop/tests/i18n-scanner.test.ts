import { describe,it,expect } from 'vitest';
import en from '../src/renderer/locales/en.json';
import ar from '../src/renderer/locales/ar.json';
import { WedgeScanner } from '../src/renderer/scanner';
describe('language and scanner',()=>{
 it('has complete key parity and Arabic translations',()=>{expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());for(const value of Object.values(ar))expect(value).toMatch(/[\u0600-\u06ff]/);});
 it('recognizes keyboard wedge bursts and rejects human typing and shortcuts',()=>{const scan=new WedgeScanner();let time=100;for(const key of 'dr-000123')scan.feed(key,time+=10);expect(scan.feed('Enter',time+10)).toBe('DR-000123');for(const key of 'abc')scan.feed(key,time+=200);expect(scan.feed('Enter',time+10)).toBeNull();scan.feed('k',time+20,true);expect(scan.feed('Enter',time+30)).toBeNull();});
});
