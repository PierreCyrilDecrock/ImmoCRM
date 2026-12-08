-- Marque le projet de test, pour que la fonction « vider_donnees_test » (migration 0019)
-- accepte d'y vider les données. À lancer UNE FOIS, sur le projet de test SEULEMENT
-- (« Immo CRM - test », identifiant kgodrynbcaacteolgorr), après la migration 0019.
--
-- NE JAMAIS LANCER SUR LE PROJET RÉEL : la marque y autoriserait l'effacement de toutes les
-- fiches. Par prudence, le script refuse de tourner sur une base qui contient plus de
-- 20 contacts non fictifs (sans l'étiquette « fictif » ni « essai de volume »).

do $marquer$
declare
  reels integer;
begin
  select count(*) into reels
    from public.contacts
   where not (etiquettes && array['fictif', 'essai de volume']::text[]);
  if reels > 20 then
    raise exception 'Cette base contient % contacts non fictifs : ce n''est pas le projet de test. Rien n''a été marqué.', reels;
  end if;
  insert into prive.projet_de_test (marque) values (true) on conflict (marque) do nothing;
end
$marquer$;

select 'Projet de test marqué le ' || to_char(marque_le, 'DD/MM/YYYY') as resultat
  from prive.projet_de_test;
