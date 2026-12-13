import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
const n=String.fromCharCode(10);
const write=async(path,content)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,content);};
const foreground=[
'<?xml version="1.0" encoding="utf-8"?>',
'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">',
'<path android:fillColor="#0D263B" android:pathData="M0,0h108v108h-108z"/>',
'<path android:fillColor="#00000000" android:strokeColor="#76F0C9" android:strokeWidth="6" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M54,27 C39,10 15,21 15,42 C15,57 34,68 54,83 C74,68 93,57 93,42 C93,21 69,10 54,27Z"/>',
'<path android:fillColor="#00000000" android:strokeColor="#F2FFFB" android:strokeWidth="5" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M17,54h18l9,-14 15,29 10,-15h22"/>',
'</vector>'].join(n);
const background=['<?xml version="1.0" encoding="utf-8"?>','<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><solid android:color="#0D263B"/></shape>'].join(n);
const adaptive=['<?xml version="1.0" encoding="utf-8"?>','<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@drawable/myfin_launcher_background"/><foreground android:drawable="@drawable/myfin_launcher_foreground"/></adaptive-icon>'].join(n);
const splash=['<?xml version="1.0" encoding="utf-8"?>','<layer-list xmlns:android="http://schemas.android.com/apk/res/android"><item android:drawable="@drawable/myfin_launcher_background"/><item android:gravity="center"><inset android:drawable="@drawable/myfin_launcher_foreground" android:inset="25%"/></item></layer-list>'].join(n);
await write("android/app/src/main/res/drawable/myfin_launcher_foreground.xml",foreground);
await write("android/app/src/main/res/drawable/myfin_launcher_background.xml",background);
await write("android/app/src/main/res/drawable/myfin_splash.xml",splash);
await write("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",adaptive);
await write("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml",adaptive);
await write("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml",foreground);
await write("android/app/src/main/res/mipmap-anydpi/ic_launcher_round.xml",foreground);
const manifestPath="android/app/src/main/AndroidManifest.xml";
let manifest=await readFile(manifestPath,"utf8");
const appStart=manifest.indexOf("<application");
if(appStart<0)throw new Error("Generated Android application tag not found.");
const appEnd=manifest.indexOf(">",appStart);
if(appEnd<0)throw new Error("Generated Android application tag is malformed.");
let tag=manifest.slice(appStart,appEnd+1);
for(const [name,value] of [["android:icon","@mipmap/ic_launcher"],["android:roundIcon","@mipmap/ic_launcher_round"],["android:label","MYFIN"]]){
 const attr=name+"=";
 const at=tag.indexOf(attr);
 if(at>=0){const q1=tag.indexOf('"',at),q2=tag.indexOf('"',q1+1);tag=tag.slice(0,q1+1)+value+tag.slice(q2);}
 else tag=tag.slice(0,-1)+" "+name+'="'+value+'">';
}
manifest=manifest.slice(0,appStart)+tag+manifest.slice(appEnd+1);
await write(manifestPath,manifest);
const stylesPath="android/app/src/main/res/values/styles.xml";
let styles=await readFile(stylesPath,"utf8");
if(!styles.includes("@drawable/myfin_splash")){
 const candidates=['name="AppTheme.NoActionBarLaunch"','name="LaunchTheme"'];
 let start=-1;
 for(const candidate of candidates){const at=styles.indexOf(candidate);if(at>=0){start=styles.lastIndexOf("<style",at);break;}}
 if(start<0)throw new Error("Generated Android launch theme not found; refusing to skip splash branding.");
 const end=styles.indexOf("</style>",start);
 if(end<0)throw new Error("Generated Android launch theme is unterminated.");
 const bodyEnd=styles.lastIndexOf(">",end);
 const items=[
 '        <item name="android:windowBackground">@drawable/myfin_splash</item>',
 '        <item name="android:windowSplashScreenBackground">#0D263B</item>',
 '        <item name="android:windowSplashScreenAnimatedIcon">@drawable/myfin_launcher_foreground</item>'
 ].join(n);
 styles=styles.slice(0,bodyEnd)+n+items+n+styles.slice(bodyEnd);
 await write(stylesPath,styles);
}
console.log("PASS: MYFIN adaptive/legacy launcher icons, app label and branded splash resources installed.");
