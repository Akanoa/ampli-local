#!/bin/sh
# Construit l'APK sans Android Studio. Sous Debian ou Ubuntu :
#   apt install default-jdk apksigner zipalign dalvik-exchange libandroid-23-java zip unzip
# puis donner le chemin d'un apktool.jar (github.com/iBotPeaches/Apktool, 2.11.1 utilisé ici) :
#   APKTOOL=/chemin/apktool.jar ./build.sh
# On n'en prend que aapt2 et la table de ressources d'Android.
set -eu
cd "$(dirname "$0")"
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
APKTOOL=${APKTOOL:?indiquez APKTOOL, voir les commentaires de build.sh}
OUT=build
rm -rf $OUT && mkdir -p $OUT/gen $OUT/classes $OUT/tools
unzip -q -j "$APKTOOL" prebuilt/android-framework.jar prebuilt/linux/aapt2 -d $OUT/tools
chmod +x $OUT/tools/aapt2
$OUT/tools/aapt2 compile --dir res -o $OUT/res.zip
$OUT/tools/aapt2 link -I $OUT/tools/android-framework.jar --manifest AndroidManifest.xml -A assets \
  --java $OUT/gen -o $OUT/raw.apk $OUT/res.zip
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -classpath "$ANDROID_JAR" -d $OUT/classes \
  $(find src $OUT/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=$OUT/classes.dex $OUT/classes
(cd $OUT && zip -q raw.apk classes.dex)
zipalign -f -p 4 $OUT/raw.apk $OUT/aligned.apk
[ -f cle-de-test.jks ] || echo "Attention : clé absente, une nouvelle est créée. L'APK ne pourra pas mettre à jour une appli déjà installée."
[ -f cle-de-test.jks ] || keytool -genkeypair -keystore cle-de-test.jks -storepass amplilocal -keypass amplilocal \
  -alias test -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=Ampli Local (cle de test)"
apksigner sign --ks cle-de-test.jks --ks-pass pass:amplilocal --key-pass pass:amplilocal \
  --out $OUT/Ampli-Local-test.apk $OUT/aligned.apk
apksigner verify --min-sdk-version 26 $OUT/Ampli-Local-test.apk && echo "OK : $OUT/Ampli-Local-test.apk"
