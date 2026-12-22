import {emitKeypressEvents} from 'node:readline';
import {createInterface} from 'node:readline/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {recoverAdmin} from './support-recovery.mjs';

function requireClosedApp(){
 if(process.platform!=='win32')return;
 const output=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"@(Get-Process -Name 'Atelier Manager','electron' -ErrorAction SilentlyContinue).Count"],{encoding:'utf8',windowsHide:true}).trim();
 if(!/^0$/.test(output))throw new Error('Exit Atelier Manager from its tray menu and close development Electron sessions first.');
}
function passwordPrompt(label){
 process.stdout.write(label);emitKeypressEvents(process.stdin);process.stdin.setRawMode(true);process.stdin.resume();
 return new Promise((resolve,reject)=>{
  let value='';
  const finish=()=>{process.stdin.off('keypress',handler);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');};
  const handler=(text,key={})=>{
   if(key.ctrl&&key.name==='c'){finish();reject(new Error('Cancelled.'));return;}
   if(key.name==='return'){finish();resolve(value);return;}
   if(key.name==='backspace'){value=value.slice(0,-1);return;}
   if(!key.ctrl&&!key.meta&&text&&[...text].every(char=>char.codePointAt(0)>=32&&char.codePointAt(0)!==127)&&value.length+text.length<=128)value+=text;
  };
  process.stdin.on('keypress',handler);
 });
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length!==1||['--help','-h'].includes(args[0])){
  console.log('Usage: npm run support:recover -- "C:\\path\\to\\atelier.sqlite"\nResets the admin password and rotates the recovery key. Requires the app to be closed. Passwords are entered privately, never as command arguments.');return;
 }
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw new Error('Run in an interactive terminal. Redirected input/output is not accepted.');
 requireClosedApp();
 console.log(`Offline support recovery\nDatabase: ${path.resolve(args[0])}\nOnly use this for a shop whose owner has authorized recovery. This replaces the admin credentials and creates a safety snapshot. Shop records and worker credentials are preserved.`);
 const prompt=createInterface({input:process.stdin,output:process.stdout});
 const answer=await prompt.question('Type RESET to continue: ');prompt.close();
 if(answer!=='RESET'){console.log('Cancelled. Nothing changed.');return;}
 const password=await passwordPrompt('New admin password (8–128 characters; hidden): ');
 const confirmation=await passwordPrompt('Repeat new password (hidden): ');
 if(password!==confirmation)throw new Error('Passwords do not match. Nothing changed.');
 requireClosedApp();
 const result=recoverAdmin(args[0],password);
 console.log(`Admin access reset.\nSafety snapshot: ${result.backup}\nNEW RECOVERY KEY — save securely now:\n${result.recoveryKey}\nThe old recovery key is invalid. Open the app and log in as Administrator with your new password.`);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
