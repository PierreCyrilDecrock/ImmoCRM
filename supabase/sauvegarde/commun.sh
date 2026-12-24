#!/usr/bin/env bash
# Outils communs aux scripts de sauvegarde et de restauration (lancés par GitHub Actions).
# Guide pour l'utilisateur : docs/sauvegarde.md.
#
# Ces scripts ne doivent JAMAIS afficher le contenu de la base ni un secret : le dépôt est
# public, et les journaux des workflows aussi.

# Identifiants des deux projets Supabase (ils figurent déjà dans l'adresse publique du site ;
# ce ne sont pas des secrets). Ils servent à vérifier que chaque secret pointe bien vers le
# projet annoncé, pour ne jamais restaurer sur le mauvais projet.
REF_PROJET_TEST='kgodrynbcaacteolgorr'
REF_PROJET_REEL='pikagadwyntsebprgwns'

# Longueur minimale de la phrase secrète : une phrase courte se devine par essais répétés.
LONGUEUR_MIN_PHRASE=20

# Affiche une erreur lisible dans GitHub Actions et arrête le script.
echec() {
  echo "::error::$*"
  exit 1
}

# Masque un texte dans les journaux GitHub (il y apparaîtra sous la forme ***).
masquer() {
  if [ -n "${1:-}" ]; then echo "::add-mask::$1"; fi
}

# Dossier de ces scripts (commun.sh est lu par les autres scripts et par les workflows).
DOSSIER_SAUVEGARDE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Outil d'examen des adresses (adresse.py), lancé en mode isolé.
examiner() {
  python3 -I "$DOSSIER_SAUVEGARDE/adresse.py" "$@"
}

# Vérifie l'adresse de connexion d'un projet (secret SUPABASE_BASE_…) et masque son mot de
# passe. L'adresse reçue est déjà nettoyée par adresse_du_projet ; le diagnostic porte sur
# la valeur brute du secret, pour expliquer précisément ce qui ne va pas, sans l'afficher.
# Usage : verifier_adresse <reel|test> <adresse> [valeur brute du secret]
verifier_adresse() {
  local projet="$1" adresse="$2" brute="${3:-$2}" nom_secret ref attendu
  if [ "$projet" = test ]; then nom_secret=SUPABASE_BASE_TEST; else nom_secret=SUPABASE_BASE_REELLE; fi
  case "$(examiner diagnostic "$brute")" in
    ok) ;;
    vide) echec "Le secret $nom_secret est vide ou absent. Voir docs/sauvegarde.md, « Les secrets à ajouter »." ;;
    jdbc) echec "Le secret $nom_secret est au format JDBC (il commence par jdbc:). Dans la fenêtre Connect de Supabase, choisissez le type « URI »." ;;
    psql) echec "Le secret $nom_secret contient une commande psql. Dans la fenêtre Connect de Supabase, choisissez le type « URI » : l'adresse commence par postgresql://." ;;
    parametres) echec "Le secret $nom_secret contient des paramètres séparés (host=…, port=…). Dans la fenêtre Connect de Supabase, choisissez le type « URI » : l'adresse commence par postgresql://." ;;
    site) echec "Le secret $nom_secret contient l'adresse du site Supabase (https://…), pas celle de la base. Prenez celle de la fenêtre Connect, type « URI », ligne « Session pooler » : elle commence par postgresql://." ;;
    autre) echec "Le secret $nom_secret contient une adresse qui ne commence pas par postgresql://. Prenez celle de la fenêtre Connect, type « URI », ligne « Session pooler »." ;;
    *) echec "Le secret $nom_secret ne contient pas d'adresse postgresql:// (seulement un mot de passe, ou une adresse coupée ?). Il faut l'adresse complète de la fenêtre Connect, type « URI », ligne « Session pooler », avec le mot de passe à la place de [YOUR-PASSWORD]." ;;
  esac
  case "$adresse" in
    *YOUR-PASSWORD* | *'['*)
      echec "L'adresse du secret $nom_secret contient encore [YOUR-PASSWORD] : remplacez-le (crochets compris) par le mot de passe de la base." ;;
  esac
  case "$adresse" in
    *pooler.supabase.com:5432/*) ;;
    *:6543/*) echec "L'adresse du secret $nom_secret est celle du « Transaction pooler » (port 6543). Prenez celle du « Session pooler » (port 5432)." ;;
    *) echec "L'adresse du secret $nom_secret n'est pas celle du « Session pooler » (…pooler.supabase.com:5432). Les serveurs de GitHub ne joignent pas l'adresse directe de la base (db.….supabase.co)." ;;
  esac
  # L'adresse et le mot de passe, tel qu'écrit et une fois décodé, ne doivent jamais s'afficher.
  masquer "$adresse"
  local ligne
  while IFS= read -r ligne; do masquer "$ligne"; done < <(examiner motdepasse "$adresse")
  [ -n "$(examiner motdepasse "$adresse" | head -n 1)" ] ||
    echec "L'adresse du secret $nom_secret ne contient pas de mot de passe : remplacez [YOUR-PASSWORD] par le mot de passe de la base."
  # L'identifiant du projet figure dans le nom d'utilisateur : postgres.<identifiant>.
  ref="$(examiner identifiant "$adresse")"
  [ -n "$ref" ] || echec "L'adresse du secret $nom_secret ne contient pas le nom d'utilisateur postgres.<identifiant du projet>. Prenez l'adresse de la fenêtre Connect, type « URI », ligne « Session pooler »."
  if [ "$projet" = test ]; then attendu="$REF_PROJET_TEST"; else attendu="$REF_PROJET_REEL"; fi
  [ "$ref" = "$attendu" ] || echec "Le secret $nom_secret pointe vers un autre projet Supabase. Vérifiez que les secrets SUPABASE_BASE_REELLE et SUPABASE_BASE_TEST ne sont pas inversés."
}

# Vérifie la phrase secrète (sans jamais l'afficher).
# Les espaces et retours à la ligne autour de la phrase (souvent collés avec elle) sont
# retirés : invisibles, ils rendraient la phrase impossible à retaper à l'ouverture.
# PHRASE_BRUTE garde la valeur exacte du secret, pour ouvrir les sauvegardes faites avant.
verifier_phrase() {
  [ -n "${PHRASE:-}" ] || echec "Le secret SAUVEGARDE_PHRASE_SECRETE est absent. Voir docs/sauvegarde.md, « Les secrets à ajouter »."
  PHRASE_BRUTE="$PHRASE"
  PHRASE="$(printf '%s' "$PHRASE_BRUTE" | python3 -I -c 'import sys; print(sys.stdin.read().strip(), end="")')"
  [ "${#PHRASE}" -ge "$LONGUEUR_MIN_PHRASE" ] || echec "La phrase secrète est trop courte : au moins $LONGUEUR_MIN_PHRASE caractères (six mots au hasard, par exemple)."
  if [ "$PHRASE" != "$PHRASE_BRUTE" ]; then
    echo "::warning::La phrase secrète enregistrée dans GitHub commence ou finit par un espace ou un retour à la ligne. Ils sont désormais ignorés ; les sauvegardes faites avant cette correction les contiennent (le workflow Restauration sait les ouvrir)."
  fi
  if printf '%s' "$PHRASE" | LC_ALL=C grep -q '[^ -~]'; then
    echo "::warning::La phrase secrète contient des lettres accentuées ou des signes spéciaux : selon le clavier et le logiciel, ils peuvent être mal reconnus à l'ouverture. Préférez des lettres sans accent, des chiffres et des espaces (voir docs/sauvegarde.md)."
  fi
  # La phrase vient d'un secret GitHub : elle est déjà masquée dans les journaux.
}

# Installe 7-Zip s'il manque (il est en principe présent sur les serveurs de GitHub).
exiger_7z() {
  command -v 7z >/dev/null 2>&1 && return 0
  sudo apt-get update -qq >/dev/null && sudo apt-get install -y -qq 7zip >/dev/null
  command -v 7z >/dev/null 2>&1 || echec "7-Zip n'a pas pu être installé."
}

# Valeur brute d'un des deux secrets d'adresse. Usage : secret_du_projet <reel|test>
secret_du_projet() {
  case "$1" in
    reel) printf '%s' "${BASE_REELLE:-}" ;;
    test) printf '%s' "${BASE_TEST:-}" ;;
    *) echec "Projet inconnu : « $1 » (attendu : reel ou test)." ;;
  esac
}

# Adresse de connexion d'un projet, débarrassée de ce qui l'entoure souvent quand on la
# copie (espaces, retour à la ligne, guillemets, « DATABASE_URL= »…).
# Usage : adresse_du_projet <reel|test>
adresse_du_projet() {
  local brute
  brute="$(secret_du_projet "$1")"
  [ -n "$brute" ] || return 0
  examiner nettoyer "$brute"
}

# Vérifie l'adresse d'un projet à partir des secrets. Usage : verifier_projet <reel|test>
verifier_projet() {
  verifier_adresse "$1" "$(adresse_du_projet "$1")" "$(secret_du_projet "$1")"
}

# ---------------------------------------------------------------------------
# Fichiers : photos des biens et justificatifs de dépenses (stockage de Supabase).
# Ils se lisent et s'écrivent par le protocole S3, avec des clés créées dans Supabase
# (Storage → S3) et gardées en secrets GitHub. Voir docs/sauvegarde.md.
# ---------------------------------------------------------------------------
ESPACES_FICHIERS='photos-biens justificatifs'

# Région d'un projet, lue dans le nom du serveur de son adresse « Session pooler ».
# Usage : region_de_l_adresse <adresse>
region_de_l_adresse() {
  printf '%s\n' "$1" | sed -n 's/.*@aws-[0-9]*-\([a-z0-9-]*\)\.pooler\.supabase\.com:.*/\1/p'
}

# Point d'accès S3 d'un projet. Usage : point_acces_stockage <reel|test>
point_acces_stockage() {
  local ref="$REF_PROJET_TEST"
  [ "$1" = reel ] && ref="$REF_PROJET_REEL"
  printf 'https://%s.storage.supabase.co/storage/v1/s3\n' "$ref"
}

# Les deux clés S3 d'un projet sont-elles fournies ? Usage : cles_stockage_presentes <reel|test>
cles_stockage_presentes() {
  if [ "$1" = reel ]; then
    [ -n "${STOCKAGE_ID_REELLE:-}" ] && [ -n "${STOCKAGE_CLE_REELLE:-}" ]
  else
    [ -n "${STOCKAGE_ID_TEST:-}" ] && [ -n "${STOCKAGE_CLE_TEST:-}" ]
  fi
}

# Lance « aws s3 … » sur le stockage d'un projet. Usage : stockage <reel|test> <arguments…>
stockage() {
  local projet="$1" id cle region
  shift
  if [ "$projet" = reel ]; then
    id="${STOCKAGE_ID_REELLE:-}" cle="${STOCKAGE_CLE_REELLE:-}"
  else
    id="${STOCKAGE_ID_TEST:-}" cle="${STOCKAGE_CLE_TEST:-}"
  fi
  region="$(region_de_l_adresse "$(adresse_du_projet "$projet")")"
  [ -n "$region" ] || echec "La région du projet « $projet » est introuvable dans son adresse de base."
  # Le stockage de Supabase ne connaît pas les sommes de contrôle ajoutées par défaut par
  # les versions récentes de l'outil « aws » : elles ne sont envoyées que si exigées.
  AWS_ACCESS_KEY_ID="$id" AWS_SECRET_ACCESS_KEY="$cle" AWS_DEFAULT_REGION="$region" \
    AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    aws --endpoint-url "$(point_acces_stockage "$projet")" "$@"
}

# Les fichiers sont rangés par compte (<compte>/<bien ou dépense>/<nom>) : avant de les
# renvoyer, leurs dossiers prennent l'identifiant du compte du projet cible.
# Usage : reclasser_fichiers <dossier des fichiers> <identifiant du compte>
reclasser_fichiers() {
  local espace dossier
  for espace in "$1"/*/; do
    [ -d "$espace" ] || continue
    for dossier in "$espace"*/; do
      [ -d "$dossier" ] || continue
      dossier="${dossier%/}"
      [ "$(basename "$dossier")" = "$2" ] && continue
      mkdir -p "$espace$2"
      cp -R "$dossier/." "$espace$2/"
      rm -rf "$dossier"
    done
  done
}
