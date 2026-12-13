import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
const write=async(path,content)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,content);};
const foreground='<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#0D263B" android:pathData="M0,0h108v108h-108z"/><path android:fillColor="#00000000" android:strokeColor="#76F0C9" android:strokeWidth="6" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M54,27 C39,10 15,21 15,42 C15,57 34,68 54,83 C74,68 93,57 93,42 C93,21 69,10 54,27Z"/><path android:fillColor="#00000000" android:strokeColor="#F2FFFB" android:strokeWidth="5" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M17,54h18l9,-14 15,29 10,-15h22"/></vector>';
const background='<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><solid android:color="#0D263B"/></shape>';
const adaptive='<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@drawable/myfin_launcher_background"/><foreground android:drawable="@drawable/myfin_launcher_foreground"/></adaptive-icon>';
const splash='<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android"><item android:drawable="@drawable/myfin_launcher_background"/><item android:gravity="center"><inset android:drawable="@drawable/myfin_launcher_foreground" android:inset="25%"/></item></layer-list>';
await write("android/app/src/main/res/drawable/myfin_launcher_foreground.xml",foreground);
await write("android/app/src/main/res/drawable/myfin_launcher_background.xml",background);
await write("android/app/src/main/res/drawable/myfin_splash.xml",splash);
await write("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",adaptive);
await write("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml",adaptive);
await write("android/app/src/main/res/mipmap-anydpi/ic_launcher.xml",foreground);
await write("android/app/src/main/res/mipmap-anydpi/ic_launcher_round.xml",foreground);
const manifestPath="android/app/src/main/AndroidManifest.xml";
let manifest=await readFile(manifestPath,"utf8");
const app=manifest.match(/<application\\b[^>]*>/s);
if(!app)throw new Error("Generated Android application tag not found.");
let tag=app[0];
for(const [name,value] of [["android:icon","@mipmap/ic_launcher"],["android:roundIcon","@mipmap/ic_launcher_round"],["android:label","MYFIN"]]){
 const re=new RegExp(name+'="[^"]*"');
 tag=re.test(tag)?tag.replace(re,name+'="'+value+'"'):tag.replace(/>$/, " "+name+'="'+value+'">');
}
manifest=manifest.replace(app[0],tag);
await write(manifestPath,manifest);
const stylesPath="android/app/src/main/res/values/styles.xml";
let styles=await readFile(stylesPath,"utf8");
if(!styles.includes("@drawable/myfin_splash")){
 const launch=/<style[^>]+name="LaunchTheme"[^>]*>([\\s\\S]*?)<\\/style>/;
 if(!launch.test(styles))throw new Error("Generated LaunchTheme not found; refusing to silently skip branded splash.");
 styles=styles.replace(launch,(whole,body)=>whole.replace(body,body+'\\n        <item name="android:windowBackground">@drawable/myfin_splash</item>'));
 await write(stylesPath,styles);
}
console.log("PASS: MYFIN adaptive/legacy launcher icons, app label and branded splash resources installed.");
