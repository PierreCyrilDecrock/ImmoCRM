// FICHIER GÉNÉRÉ — ne pas modifier à la main.
// Il décrit les tables de la base, telles que Supabase les connaît (projet de test).
// Pour le régénérer après une migration : voir docs/donnees.md, « Types TypeScript ».

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  public: {
    Tables: {
      activites: {
        Row: {
          annonce_id: string | null
          archived_at: string | null
          bien_id: string | null
          campagne_id: string | null
          compte_rendu: string
          contact_id: string | null
          created_at: string
          date_activite: string
          duree: number | null
          heure: string
          id: string
          porte_numero: string
          porte_resultat: string | null
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          resultat: string | null
          type: string
          updated_at: string
          user_id: string
          visite_interet: string | null
          visite_points_negatifs: string
          visite_points_negatifs_choix: string[]
          visite_points_positifs: string
          visite_suite: string | null
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          annonce_id?: string | null
          archived_at?: string | null
          bien_id?: string | null
          campagne_id?: string | null
          compte_rendu?: string
          contact_id?: string | null
          created_at?: string
          date_activite?: string
          duree?: number | null
          heure?: string
          id?: string
          porte_numero?: string
          porte_resultat?: string | null
          projet_acquereur_id?: string | null
          projet_vendeur_id?: string | null
          resultat?: string | null
          type: string
          updated_at?: string
          user_id?: string
          visite_interet?: string | null
          visite_points_negatifs?: string
          visite_points_negatifs_choix?: string[]
          visite_points_positifs?: string
          visite_suite?: string | null
          zone_id?: string | null
        }
        Update: {
          annonce_id?: string | null
          archived_at?: string | null
          bien_id?: string | null
          campagne_id?: string | null
          compte_rendu?: string
          contact_id?: string | null
          created_at?: string
          date_activite?: string
          duree?: number | null
          heure?: string
          id?: string
          porte_numero?: string
          porte_resultat?: string | null
          projet_acquereur_id?: string | null
          projet_vendeur_id?: string | null
          resultat?: string | null
          type?: string
          updated_at?: string
          user_id?: string
          visite_interet?: string | null
          visite_points_negatifs?: string
          visite_points_negatifs_choix?: string[]
          visite_points_positifs?: string
          visite_suite?: string | null
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'activites_annonce_fk'
            columns: ['user_id', 'annonce_id']
            isOneToOne: false
            referencedRelation: 'annonces_pige'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'activites_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'activites_campagne_fk'
            columns: ['user_id', 'campagne_id']
            isOneToOne: false
            referencedRelation: 'campagnes'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'activites_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'activites_projet_acquereur_fk'
            columns: ['user_id', 'projet_acquereur_id']
            isOneToOne: false
            referencedRelation: 'projets_acquereurs'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'activites_projet_vendeur_fk'
            columns: ['user_id', 'projet_vendeur_id']
            isOneToOne: false
            referencedRelation: 'projets_vendeurs'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'activites_zone_fk'
            columns: ['user_id', 'zone_id']
            isOneToOne: false
            referencedRelation: 'zones'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      agenda_flux: {
        Row: {
          adresse_site: string
          created_at: string
          derniere_lecture_le: string | null
          id: string
          jeton: string | null
          jeton_cree_le: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adresse_site?: string
          created_at?: string
          derniere_lecture_le?: string | null
          id?: string
          jeton?: string | null
          jeton_cree_le?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          adresse_site?: string
          created_at?: string
          derniere_lecture_le?: string | null
          id?: string
          jeton?: string | null
          jeton_cree_le?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      alertes_reportees: {
        Row: {
          cle: string
          created_at: string
          id: string
          jusqu_au: string
          motif: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cle: string
          created_at?: string
          id?: string
          jusqu_au: string
          motif?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          cle?: string
          created_at?: string
          id?: string
          jusqu_au?: string
          motif?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      annonces_pige: {
        Row: {
          adresse: string
          appels: number
          archived_at: string | null
          campagne_id: string | null
          contact_id: string | null
          created_at: string
          dernier_appel_le: string | null
          id: string
          lien: string
          notes: string
          premier_appel_le: string | null
          prix: number | null
          rappel_le: string | null
          reponse: string
          type_bien: string
          updated_at: string
          user_id: string
          ville: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          adresse?: string
          appels?: number
          archived_at?: string | null
          campagne_id?: string | null
          contact_id?: string | null
          created_at?: string
          dernier_appel_le?: string | null
          id?: string
          lien?: string
          notes?: string
          premier_appel_le?: string | null
          prix?: number | null
          rappel_le?: string | null
          reponse?: string
          type_bien?: string
          updated_at?: string
          user_id?: string
          ville?: string
          zone_id?: string | null
        }
        Update: {
          adresse?: string
          appels?: number
          archived_at?: string | null
          campagne_id?: string | null
          contact_id?: string | null
          created_at?: string
          dernier_appel_le?: string | null
          id?: string
          lien?: string
          notes?: string
          premier_appel_le?: string | null
          prix?: number | null
          rappel_le?: string | null
          reponse?: string
          type_bien?: string
          updated_at?: string
          user_id?: string
          ville?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'annonces_pige_campagne_fk'
            columns: ['user_id', 'campagne_id']
            isOneToOne: false
            referencedRelation: 'campagnes'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'annonces_pige_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'annonces_pige_zone_fk'
            columns: ['user_id', 'zone_id']
            isOneToOne: false
            referencedRelation: 'zones'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      appels_sans_accord: {
        Row: {
          archived_at: string | null
          contact_id: string
          created_at: string
          detail: string
          id: string
          motif: string
          telephone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          contact_id: string
          created_at?: string
          detail?: string
          id?: string
          motif: string
          telephone?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          contact_id?: string
          created_at?: string
          detail?: string
          id?: string
          motif?: string
          telephone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'appels_sans_accord_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      biens: {
        Row: {
          adresse: string
          adresse_numero: number | null
          adresse_suffixe: string
          annee_construction: number | null
          archived_at: string | null
          categorie: string | null
          chambres: number | null
          charges_annuelles: number | null
          code_postal: string
          commerce_activite: string
          commerce_bail: string
          commerce_loyer: number | null
          commerce_nature: string | null
          complement: string
          constructible: boolean | null
          copropriete: boolean | null
          created_at: string
          date_livraison: string | null
          description: string
          dpe_classe: string | null
          dpe_date: string | null
          dpe_valeur: number | null
          etage: number | null
          etat: string | null
          ges_classe: string | null
          ges_date: string | null
          ges_valeur: number | null
          id: string
          latitude: number | null
          longitude: number | null
          lot: string
          pieces: number | null
          position_source: string | null
          prix: number | null
          programme: string
          recherche: string
          statut: string
          surface: number | null
          surface_terrain: number | null
          taxe_fonciere: number | null
          type: string
          updated_at: string
          user_id: string
          viabilise: boolean | null
          viager_ages: number[]
          viager_bouquet: number | null
          viager_occupation: string | null
          viager_rente: number | null
          ville: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          adresse: string
          adresse_numero?: number | null
          adresse_suffixe?: string
          annee_construction?: number | null
          archived_at?: string | null
          categorie?: string | null
          chambres?: number | null
          charges_annuelles?: number | null
          code_postal?: string
          commerce_activite?: string
          commerce_bail?: string
          commerce_loyer?: number | null
          commerce_nature?: string | null
          complement?: string
          constructible?: boolean | null
          copropriete?: boolean | null
          created_at?: string
          date_livraison?: string | null
          description?: string
          dpe_classe?: string | null
          dpe_date?: string | null
          dpe_valeur?: number | null
          etage?: number | null
          etat?: string | null
          ges_classe?: string | null
          ges_date?: string | null
          ges_valeur?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          lot?: string
          pieces?: number | null
          position_source?: string | null
          prix?: number | null
          programme?: string
          recherche?: string
          statut?: string
          surface?: number | null
          surface_terrain?: number | null
          taxe_fonciere?: number | null
          type: string
          updated_at?: string
          user_id?: string
          viabilise?: boolean | null
          viager_ages?: number[]
          viager_bouquet?: number | null
          viager_occupation?: string | null
          viager_rente?: number | null
          ville?: string
          zone_id?: string | null
        }
        Update: {
          adresse?: string
          adresse_numero?: number | null
          adresse_suffixe?: string
          annee_construction?: number | null
          archived_at?: string | null
          categorie?: string | null
          chambres?: number | null
          charges_annuelles?: number | null
          code_postal?: string
          commerce_activite?: string
          commerce_bail?: string
          commerce_loyer?: number | null
          commerce_nature?: string | null
          complement?: string
          constructible?: boolean | null
          copropriete?: boolean | null
          created_at?: string
          date_livraison?: string | null
          description?: string
          dpe_classe?: string | null
          dpe_date?: string | null
          dpe_valeur?: number | null
          etage?: number | null
          etat?: string | null
          ges_classe?: string | null
          ges_date?: string | null
          ges_valeur?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          lot?: string
          pieces?: number | null
          position_source?: string | null
          prix?: number | null
          programme?: string
          recherche?: string
          statut?: string
          surface?: number | null
          surface_terrain?: number | null
          taxe_fonciere?: number | null
          type?: string
          updated_at?: string
          user_id?: string
          viabilise?: boolean | null
          viager_ages?: number[]
          viager_bouquet?: number | null
          viager_occupation?: string | null
          viager_rente?: number | null
          ville?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'biens_zone_fk'
            columns: ['user_id', 'zone_id']
            isOneToOne: false
            referencedRelation: 'zones'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      biens_photos: {
        Row: {
          bien_id: string
          chemin: string
          chemin_vignette: string
          created_at: string
          id: string
          rang: number
          taille: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bien_id: string
          chemin: string
          chemin_vignette: string
          created_at?: string
          id?: string
          rang?: number
          taille: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          bien_id?: string
          chemin?: string
          chemin_vignette?: string
          created_at?: string
          id?: string
          rang?: number
          taille?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'biens_photos_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      biens_prix: {
        Row: {
          archived_at: string | null
          bien_id: string
          created_at: string
          id: string
          motif: string | null
          motif_detail: string
          origine: string | null
          prix: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bien_id: string
          created_at?: string
          id?: string
          motif?: string | null
          motif_detail?: string
          origine?: string | null
          prix: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          bien_id?: string
          created_at?: string
          id?: string
          motif?: string | null
          motif_detail?: string
          origine?: string | null
          prix?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'biens_prix_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      biens_proposes: {
        Row: {
          archived_at: string | null
          bien_id: string
          created_at: string
          id: string
          prix_propose: number | null
          projet_acquereur_id: string
          propose_le: string
          raison_refus: string
          raison_refus_choix: string[]
          reaction: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bien_id: string
          created_at?: string
          id?: string
          prix_propose?: number | null
          projet_acquereur_id: string
          propose_le?: string
          raison_refus?: string
          raison_refus_choix?: string[]
          reaction?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          bien_id?: string
          created_at?: string
          id?: string
          prix_propose?: number | null
          projet_acquereur_id?: string
          propose_le?: string
          raison_refus?: string
          raison_refus_choix?: string[]
          reaction?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'biens_proposes_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'biens_proposes_projet_fk'
            columns: ['user_id', 'projet_acquereur_id']
            isOneToOne: false
            referencedRelation: 'projets_acquereurs'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      biens_proprietaires: {
        Row: {
          archived_at: string | null
          bien_id: string
          contact_id: string
          created_at: string
          id: string
          quote_part: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bien_id: string
          contact_id: string
          created_at?: string
          id?: string
          quote_part?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          bien_id?: string
          contact_id?: string
          created_at?: string
          id?: string
          quote_part?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'biens_proprietaires_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'biens_proprietaires_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      campagnes: {
        Row: {
          archived_at: string | null
          created_at: string
          date_debut: string
          date_fin: string | null
          exemplaires: number | null
          id: string
          nom: string
          notes: string
          objectif: string
          support: string
          type: string
          updated_at: string
          user_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          date_debut?: string
          date_fin?: string | null
          exemplaires?: number | null
          id?: string
          nom: string
          notes?: string
          objectif?: string
          support?: string
          type: string
          updated_at?: string
          user_id?: string
          zone_id?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          date_debut?: string
          date_fin?: string | null
          exemplaires?: number | null
          id?: string
          nom?: string
          notes?: string
          objectif?: string
          support?: string
          type?: string
          updated_at?: string
          user_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'campagnes_zone_fk'
            columns: ['user_id', 'zone_id']
            isOneToOne: false
            referencedRelation: 'zones'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      checklists_modeles: {
        Row: {
          archived_at: string | null
          condition: string
          controle: string | null
          created_at: string
          delai_jours: number | null
          detail: string
          id: string
          libelle: string
          modele: string
          rang: number
          updated_at: string
          user_id: string
          vigilance: boolean
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          condition?: string
          controle?: string | null
          created_at?: string
          delai_jours?: number | null
          detail?: string
          id?: string
          libelle: string
          modele: string
          rang?: number
          updated_at?: string
          user_id?: string
          vigilance?: boolean
        }
        Update: {
          archived_at?: string | null
          condition?: string
          controle?: string | null
          created_at?: string
          delai_jours?: number | null
          detail?: string
          id?: string
          libelle?: string
          modele?: string
          rang?: number
          updated_at?: string
          user_id?: string
          vigilance?: boolean
        }
        Relationships: []
      }
      contacts: {
        Row: {
          accord_appel: string
          accord_appel_date: string | null
          accord_appel_preuve: string
          adresse: string
          anonymise_le: string | null
          archived_at: string | null
          campagne_id: string | null
          civilite: string | null
          client_existant: boolean
          code_postal: string
          collecte_date: string
          collecte_origine: string
          courriels: string[]
          created_at: string
          dernier_contact_le: string
          etiquettes: string[]
          fusionne_dans_id: string | null
          id: string
          nom: string
          nom_tri: string
          notes: string
          opposition_demarchage: boolean
          opposition_demarchage_date: string | null
          prenom: string
          prochaine_action_le: string | null
          raison_sociale: string
          recherche: string
          recommande_par_id: string | null
          roles: string[]
          sans_prochaine_action_le: string | null
          source: string | null
          source_detail: string
          telephones: string[]
          temperature: string | null
          type: string
          updated_at: string
          user_id: string
          ville: string
        }
        ComputedFields: never
        Insert: {
          accord_appel?: string
          accord_appel_date?: string | null
          accord_appel_preuve?: string
          adresse?: string
          anonymise_le?: string | null
          archived_at?: string | null
          campagne_id?: string | null
          civilite?: string | null
          client_existant?: boolean
          code_postal?: string
          collecte_date?: string
          collecte_origine?: string
          courriels?: string[]
          created_at?: string
          dernier_contact_le?: string
          etiquettes?: string[]
          fusionne_dans_id?: string | null
          id?: string
          nom?: string
          nom_tri?: string
          notes?: string
          opposition_demarchage?: boolean
          opposition_demarchage_date?: string | null
          prenom?: string
          prochaine_action_le?: string | null
          raison_sociale?: string
          recherche?: string
          recommande_par_id?: string | null
          roles?: string[]
          sans_prochaine_action_le?: string | null
          source?: string | null
          source_detail?: string
          telephones?: string[]
          temperature?: string | null
          type?: string
          updated_at?: string
          user_id?: string
          ville?: string
        }
        Update: {
          accord_appel?: string
          accord_appel_date?: string | null
          accord_appel_preuve?: string
          adresse?: string
          anonymise_le?: string | null
          archived_at?: string | null
          campagne_id?: string | null
          civilite?: string | null
          client_existant?: boolean
          code_postal?: string
          collecte_date?: string
          collecte_origine?: string
          courriels?: string[]
          created_at?: string
          dernier_contact_le?: string
          etiquettes?: string[]
          fusionne_dans_id?: string | null
          id?: string
          nom?: string
          nom_tri?: string
          notes?: string
          opposition_demarchage?: boolean
          opposition_demarchage_date?: string | null
          prenom?: string
          prochaine_action_le?: string | null
          raison_sociale?: string
          recherche?: string
          recommande_par_id?: string | null
          roles?: string[]
          sans_prochaine_action_le?: string | null
          source?: string | null
          source_detail?: string
          telephones?: string[]
          temperature?: string | null
          type?: string
          updated_at?: string
          user_id?: string
          ville?: string
        }
        Relationships: [
          {
            foreignKeyName: 'contacts_campagne_fk'
            columns: ['user_id', 'campagne_id']
            isOneToOne: false
            referencedRelation: 'campagnes'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'contacts_fusionne_dans_fk'
            columns: ['user_id', 'fusionne_dans_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'contacts_recommande_par_fk'
            columns: ['user_id', 'recommande_par_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      depenses: {
        Row: {
          archived_at: string | null
          categorie: string
          created_at: string
          depense_le: string
          id: string
          justificatif: string | null
          justificatif_taille: number | null
          montant: number
          note: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          categorie: string
          created_at?: string
          depense_le?: string
          id?: string
          justificatif?: string | null
          justificatif_taille?: number | null
          montant: number
          note?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          categorie?: string
          created_at?: string
          depense_le?: string
          id?: string
          justificatif?: string | null
          justificatif_taille?: number | null
          montant?: number
          note?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      echeances_pro: {
        Row: {
          archived_at: string | null
          created_at: string
          fin_le: string
          id: string
          libelle: string
          nature: string
          note: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          fin_le: string
          id?: string
          libelle: string
          nature: string
          note?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          fin_le?: string
          id?: string
          libelle?: string
          nature?: string
          note?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      formations: {
        Row: {
          archived_at: string | null
          created_at: string
          heures: number
          id: string
          intitule: string
          justificatif: string | null
          justificatif_taille: number | null
          organisme: string
          suivie_le: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          heures: number
          id?: string
          intitule: string
          justificatif?: string | null
          justificatif_taille?: number | null
          organisme?: string
          suivie_le?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          heures?: number
          id?: string
          intitule?: string
          justificatif?: string | null
          justificatif_taille?: number | null
          organisme?: string
          suivie_le?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      historique: {
        Row: {
          activite_id: string | null
          ancienne: Json | null
          champ: string
          change_le: string
          contact_id: string | null
          created_at: string
          genre: string
          id: string
          jour: string
          nouvelle: NonNullable<Json>
          objet: string
          objet_id: string
          origine: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activite_id?: string | null
          ancienne?: Json | null
          champ: string
          change_le?: string
          contact_id?: string | null
          created_at?: string
          genre: string
          id?: string
          jour?: never
          nouvelle: NonNullable<Json>
          objet: string
          objet_id: string
          origine?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          activite_id?: string | null
          ancienne?: Json | null
          champ?: string
          change_le?: string
          contact_id?: string | null
          created_at?: string
          genre?: string
          id?: string
          jour?: never
          nouvelle?: NonNullable<Json>
          objet?: string
          objet_id?: string
          origine?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'historique_activite_id_fkey'
            columns: ['activite_id']
            isOneToOne: false
            referencedRelation: 'activites'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'historique_contact'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      mandats: {
        Row: {
          archived_at: string | null
          bien_id: string
          created_at: string
          date_debut: string | null
          date_fin: string | null
          date_signature: string
          demande_expresse: boolean
          demande_expresse_le: string | null
          duree_mois: number | null
          etat: string
          etat_le: string | null
          honoraires_charge: string
          honoraires_montant: number | null
          honoraires_pourcentage: number | null
          hors_etablissement: boolean
          id: string
          notes: string
          numero: string
          prix_vente: number
          projet_vendeur_id: string | null
          reconduction: boolean
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bien_id: string
          created_at?: string
          date_debut?: string | null
          date_fin?: string | null
          date_signature: string
          demande_expresse?: boolean
          demande_expresse_le?: string | null
          duree_mois?: number | null
          etat?: string
          etat_le?: string | null
          honoraires_charge?: string
          honoraires_montant?: number | null
          honoraires_pourcentage?: number | null
          hors_etablissement?: boolean
          id?: string
          notes?: string
          numero?: string
          prix_vente: number
          projet_vendeur_id?: string | null
          reconduction?: boolean
          type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          bien_id?: string
          created_at?: string
          date_debut?: string | null
          date_fin?: string | null
          date_signature?: string
          demande_expresse?: boolean
          demande_expresse_le?: string | null
          duree_mois?: number | null
          etat?: string
          etat_le?: string | null
          honoraires_charge?: string
          honoraires_montant?: number | null
          honoraires_pourcentage?: number | null
          hors_etablissement?: boolean
          id?: string
          notes?: string
          numero?: string
          prix_vente?: number
          projet_vendeur_id?: string | null
          reconduction?: boolean
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mandats_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'mandats_projet_vendeur_fk'
            columns: ['user_id', 'projet_vendeur_id']
            isOneToOne: false
            referencedRelation: 'projets_vendeurs'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      mandats_avenants: {
        Row: {
          ancien_prix: number | null
          ancienne_date_fin: string | null
          archived_at: string | null
          created_at: string
          date_avenant: string
          details: string
          id: string
          mandat_id: string
          motif_prix: string | null
          nature: string
          nouveau_prix: number | null
          nouvelle_date_fin: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ancien_prix?: number | null
          ancienne_date_fin?: string | null
          archived_at?: string | null
          created_at?: string
          date_avenant: string
          details?: string
          id?: string
          mandat_id: string
          motif_prix?: string | null
          nature: string
          nouveau_prix?: number | null
          nouvelle_date_fin?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          ancien_prix?: number | null
          ancienne_date_fin?: string | null
          archived_at?: string | null
          created_at?: string
          date_avenant?: string
          details?: string
          id?: string
          mandat_id?: string
          motif_prix?: string | null
          nature?: string
          nouveau_prix?: number | null
          nouvelle_date_fin?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mandats_avenants_mandat_fk'
            columns: ['user_id', 'mandat_id']
            isOneToOne: false
            referencedRelation: 'mandats'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      mandats_checklist: {
        Row: {
          archived_at: string | null
          controle: string | null
          created_at: string
          detail: string
          echeance_le: string | null
          faite_le: string | null
          id: string
          libelle: string
          mandat_id: string
          note: string
          rang: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          controle?: string | null
          created_at?: string
          detail?: string
          echeance_le?: string | null
          faite_le?: string | null
          id?: string
          libelle: string
          mandat_id: string
          note?: string
          rang?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          controle?: string | null
          created_at?: string
          detail?: string
          echeance_le?: string | null
          faite_le?: string | null
          id?: string
          libelle?: string
          mandat_id?: string
          note?: string
          rang?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mandats_checklist_mandat_fk'
            columns: ['user_id', 'mandat_id']
            isOneToOne: false
            referencedRelation: 'mandats'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      mandats_comptes_rendus: {
        Row: {
          activite_id: string | null
          archived_at: string | null
          canal: string
          created_at: string
          depuis: string
          envoye_le: string
          id: string
          mandat_id: string
          nb_visites: number
          texte: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activite_id?: string | null
          archived_at?: string | null
          canal: string
          created_at?: string
          depuis: string
          envoye_le?: string
          id?: string
          mandat_id: string
          nb_visites?: number
          texte: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          activite_id?: string | null
          archived_at?: string | null
          canal?: string
          created_at?: string
          depuis?: string
          envoye_le?: string
          id?: string
          mandat_id?: string
          nb_visites?: number
          texte?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mandats_comptes_rendus_activite_fk'
            columns: ['activite_id']
            isOneToOne: false
            referencedRelation: 'activites'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'mandats_comptes_rendus_mandat_fk'
            columns: ['user_id', 'mandat_id']
            isOneToOne: false
            referencedRelation: 'mandats'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      modeles_messages: {
        Row: {
          archived_at: string | null
          canal: string
          created_at: string
          id: string
          nom: string
          objet: string
          prospection: boolean
          texte: string
          updated_at: string
          usage: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          canal?: string
          created_at?: string
          id?: string
          nom: string
          objet?: string
          prospection?: boolean
          texte: string
          updated_at?: string
          usage?: string | null
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          canal?: string
          created_at?: string
          id?: string
          nom?: string
          objet?: string
          prospection?: boolean
          texte?: string
          updated_at?: string
          usage?: string | null
          user_id?: string
        }
        Relationships: []
      }
      objectifs: {
        Row: {
          annee: number
          created_at: string
          effort_appels: number | null
          effort_contacts: number | null
          effort_estimations: number | null
          effort_portes: number | null
          honoraire_moyen: number
          honoraires_vises: number
          id: string
          taux_contacts_estimations: number
          taux_estimations_mandats: number
          taux_mandats_ventes: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          annee: number
          created_at?: string
          effort_appels?: number | null
          effort_contacts?: number | null
          effort_estimations?: number | null
          effort_portes?: number | null
          honoraire_moyen: number
          honoraires_vises: number
          id?: string
          taux_contacts_estimations: number
          taux_estimations_mandats: number
          taux_mandats_ventes: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          annee?: number
          created_at?: string
          effort_appels?: number | null
          effort_contacts?: number | null
          effort_estimations?: number | null
          effort_portes?: number | null
          honoraire_moyen?: number
          honoraires_vises?: number
          id?: string
          taux_contacts_estimations?: number
          taux_estimations_mandats?: number
          taux_mandats_ventes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      offres: {
        Row: {
          archived_at: string | null
          bien_id: string
          conditions: string
          contre_le: string | null
          contre_montant: number | null
          created_at: string
          details: string
          etat: string
          id: string
          montant: number
          offre_le: string
          projet_acquereur_id: string
          reponse_le: string | null
          updated_at: string
          user_id: string
          validite_le: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bien_id: string
          conditions?: string
          contre_le?: string | null
          contre_montant?: number | null
          created_at?: string
          details?: string
          etat?: string
          id?: string
          montant: number
          offre_le: string
          projet_acquereur_id: string
          reponse_le?: string | null
          updated_at?: string
          user_id?: string
          validite_le?: string | null
        }
        Update: {
          archived_at?: string | null
          bien_id?: string
          conditions?: string
          contre_le?: string | null
          contre_montant?: number | null
          created_at?: string
          details?: string
          etat?: string
          id?: string
          montant?: number
          offre_le?: string
          projet_acquereur_id?: string
          reponse_le?: string | null
          updated_at?: string
          user_id?: string
          validite_le?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'offres_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'offres_projet_acquereur_fk'
            columns: ['user_id', 'projet_acquereur_id']
            isOneToOne: false
            referencedRelation: 'projets_acquereurs'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      offres_tours: {
        Row: {
          auteur: string
          conditions: string
          created_at: string
          details: string
          id: string
          montant: number
          offre_id: string
          rang: number
          tour_le: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auteur: string
          conditions?: string
          created_at?: string
          details?: string
          id?: string
          montant: number
          offre_id: string
          rang?: number
          tour_le: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          auteur?: string
          conditions?: string
          created_at?: string
          details?: string
          id?: string
          montant?: number
          offre_id?: string
          rang?: number
          tour_le?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'offres_tours_offre_fk'
            columns: ['user_id', 'offre_id']
            isOneToOne: false
            referencedRelation: 'offres'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      photos_chiffres: {
        Row: {
          chiffres: NonNullable<Json>
          created_at: string
          genre: string
          id: string
          periode: string
          user_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          chiffres: NonNullable<Json>
          created_at?: string
          genre: string
          id?: string
          periode: string
          user_id?: string
          zone_id?: string | null
        }
        Update: {
          chiffres?: NonNullable<Json>
          created_at?: string
          genre?: string
          id?: string
          periode?: string
          user_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'photos_chiffres_zone_fk'
            columns: ['user_id', 'zone_id']
            isOneToOne: false
            referencedRelation: 'zones'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      priorites_du_jour: {
        Row: {
          action_1: string
          action_2: string
          action_3: string
          created_at: string
          faite_1: boolean
          faite_2: boolean
          faite_3: boolean
          id: string
          jour: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_1?: string
          action_2?: string
          action_3?: string
          created_at?: string
          faite_1?: boolean
          faite_2?: boolean
          faite_3?: boolean
          id?: string
          jour: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          action_1?: string
          action_2?: string
          action_3?: string
          created_at?: string
          faite_1?: boolean
          faite_2?: boolean
          faite_3?: boolean
          id?: string
          jour?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      projets_acquereurs: {
        Row: {
          accord_principe: boolean
          apport: number | null
          archived_at: string | null
          bien_a_vendre: boolean
          bien_origine_id: string | null
          budget_max: number | null
          budget_min: number | null
          categories_biens: string[]
          co_acquereur_id: string | null
          contact_id: string
          created_at: string
          criteres_indispensables: string
          criteres_souhaites: string
          etape: string
          etape_le: string
          etat: string
          financement: string | null
          id: string
          motif_perte: string | null
          motif_perte_detail: string
          notes: string
          offre_bien_id: string | null
          offre_le: string | null
          origine: string | null
          pieces_min: number | null
          portail: string
          recontacter_le: string | null
          recue_le: string | null
          secteurs: string[]
          surface_min: number | null
          types_biens: string[]
          updated_at: string
          urgence: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accord_principe?: boolean
          apport?: number | null
          archived_at?: string | null
          bien_a_vendre?: boolean
          bien_origine_id?: string | null
          budget_max?: number | null
          budget_min?: number | null
          categories_biens?: string[]
          co_acquereur_id?: string | null
          contact_id: string
          created_at?: string
          criteres_indispensables?: string
          criteres_souhaites?: string
          etape?: string
          etape_le?: string
          etat?: string
          financement?: string | null
          id?: string
          motif_perte?: string | null
          motif_perte_detail?: string
          notes?: string
          offre_bien_id?: string | null
          offre_le?: string | null
          origine?: string | null
          pieces_min?: number | null
          portail?: string
          recontacter_le?: string | null
          recue_le?: string | null
          secteurs?: string[]
          surface_min?: number | null
          types_biens?: string[]
          updated_at?: string
          urgence?: string | null
          user_id?: string
        }
        Update: {
          accord_principe?: boolean
          apport?: number | null
          archived_at?: string | null
          bien_a_vendre?: boolean
          bien_origine_id?: string | null
          budget_max?: number | null
          budget_min?: number | null
          categories_biens?: string[]
          co_acquereur_id?: string | null
          contact_id?: string
          created_at?: string
          criteres_indispensables?: string
          criteres_souhaites?: string
          etape?: string
          etape_le?: string
          etat?: string
          financement?: string | null
          id?: string
          motif_perte?: string | null
          motif_perte_detail?: string
          notes?: string
          offre_bien_id?: string | null
          offre_le?: string | null
          origine?: string | null
          pieces_min?: number | null
          portail?: string
          recontacter_le?: string | null
          recue_le?: string | null
          secteurs?: string[]
          surface_min?: number | null
          types_biens?: string[]
          updated_at?: string
          urgence?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'projets_acquereurs_bien_origine_fk'
            columns: ['user_id', 'bien_origine_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'projets_acquereurs_co_acquereur_fk'
            columns: ['user_id', 'co_acquereur_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'projets_acquereurs_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'projets_acquereurs_offre_bien_fk'
            columns: ['user_id', 'offre_bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      projets_vendeurs: {
        Row: {
          agences_consultees: string
          archived_at: string | null
          avis_remis_le: string | null
          bien_id: string
          contact_id: string
          created_at: string
          echeance_souhaitee: string | null
          estimation_basse: number | null
          estimation_haute: number | null
          estimation_le: string | null
          etape: string
          etape_le: string
          etat: string
          id: string
          mandat_ailleurs: boolean
          mandat_ailleurs_fin: string | null
          mandat_le: string | null
          mandat_type: string | null
          motif_perte: string | null
          motif_perte_detail: string
          motif_vente: string
          motif_vente_choix: string | null
          notes: string
          prix_espere: number | null
          recontacter_le: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agences_consultees?: string
          archived_at?: string | null
          avis_remis_le?: string | null
          bien_id: string
          contact_id: string
          created_at?: string
          echeance_souhaitee?: string | null
          estimation_basse?: number | null
          estimation_haute?: number | null
          estimation_le?: string | null
          etape?: string
          etape_le?: string
          etat?: string
          id?: string
          mandat_ailleurs?: boolean
          mandat_ailleurs_fin?: string | null
          mandat_le?: string | null
          mandat_type?: string | null
          motif_perte?: string | null
          motif_perte_detail?: string
          motif_vente?: string
          motif_vente_choix?: string | null
          notes?: string
          prix_espere?: number | null
          recontacter_le?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          agences_consultees?: string
          archived_at?: string | null
          avis_remis_le?: string | null
          bien_id?: string
          contact_id?: string
          created_at?: string
          echeance_souhaitee?: string | null
          estimation_basse?: number | null
          estimation_haute?: number | null
          estimation_le?: string | null
          etape?: string
          etape_le?: string
          etat?: string
          id?: string
          mandat_ailleurs?: boolean
          mandat_ailleurs_fin?: string | null
          mandat_le?: string | null
          mandat_type?: string | null
          motif_perte?: string | null
          motif_perte_detail?: string
          motif_vente?: string
          motif_vente_choix?: string | null
          notes?: string
          prix_espere?: number | null
          recontacter_le?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'projets_vendeurs_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'projets_vendeurs_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      reglages: {
        Row: {
          apparence: NonNullable<Json>
          automatisations: NonNullable<Json>
          created_at: string
          dernier_export_le: string | null
          derniere_sauvegarde_le: string | null
          formation_heures_objectif: number
          id: string
          inactives_mois: number
          mention_agent_commercial: string
          nom_affiche: string
          relance_chaud: string
          relance_froid: string
          relance_tiede: string
          relance_veille: string
          tri_inactives_le: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apparence?: NonNullable<Json>
          automatisations?: NonNullable<Json>
          created_at?: string
          dernier_export_le?: string | null
          derniere_sauvegarde_le?: string | null
          formation_heures_objectif?: number
          id?: string
          inactives_mois?: number
          mention_agent_commercial?: string
          nom_affiche?: string
          relance_chaud?: string
          relance_froid?: string
          relance_tiede?: string
          relance_veille?: string
          tri_inactives_le?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          apparence?: NonNullable<Json>
          automatisations?: NonNullable<Json>
          created_at?: string
          dernier_export_le?: string | null
          derniere_sauvegarde_le?: string | null
          formation_heures_objectif?: number
          id?: string
          inactives_mois?: number
          mention_agent_commercial?: string
          nom_affiche?: string
          relance_chaud?: string
          relance_froid?: string
          relance_tiede?: string
          relance_veille?: string
          tri_inactives_le?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      revues: {
        Row: {
          archived_at: string | null
          chiffres: Json | null
          created_at: string
          creneaux: number
          id: string
          note: string
          plan_prospection: string
          semaine: string
          terminee_le: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          chiffres?: Json | null
          created_at?: string
          creneaux?: number
          id?: string
          note?: string
          plan_prospection?: string
          semaine: string
          terminee_le?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          chiffres?: Json | null
          created_at?: string
          creneaux?: number
          id?: string
          note?: string
          plan_prospection?: string
          semaine?: string
          terminee_le?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      taches: {
        Row: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          automatisation?: string | null
          automatisation_cle?: string | null
          bien_id?: string | null
          categorie?: string
          cloturee_le?: string | null
          compte_rendu_mandat_id?: string | null
          contact_id?: string | null
          created_at?: string
          duree?: number | null
          echeance: string
          etat?: string
          heure?: string | null
          id?: string
          lieu?: string
          mandat_checklist_id?: string | null
          motif?: string
          priorite?: number
          projet_acquereur_id?: string | null
          projet_vendeur_id?: string | null
          recurrence?: string | null
          recurrence_ancre?: string | null
          recurrence_rang?: number
          revue_semaine?: boolean
          titre: string
          transaction_echeance_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          automatisation?: string | null
          automatisation_cle?: string | null
          bien_id?: string | null
          categorie?: string
          cloturee_le?: string | null
          compte_rendu_mandat_id?: string | null
          contact_id?: string | null
          created_at?: string
          duree?: number | null
          echeance?: string
          etat?: string
          heure?: string | null
          id?: string
          lieu?: string
          mandat_checklist_id?: string | null
          motif?: string
          priorite?: number
          projet_acquereur_id?: string | null
          projet_vendeur_id?: string | null
          recurrence?: string | null
          recurrence_ancre?: string | null
          recurrence_rang?: number
          revue_semaine?: boolean
          titre?: string
          transaction_echeance_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'taches_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'taches_compte_rendu_mandat_fk'
            columns: ['user_id', 'compte_rendu_mandat_id']
            isOneToOne: false
            referencedRelation: 'mandats'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'taches_contact_fk'
            columns: ['user_id', 'contact_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'taches_mandat_checklist_fk'
            columns: ['user_id', 'mandat_checklist_id']
            isOneToOne: false
            referencedRelation: 'mandats_checklist'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'taches_projet_acquereur_fk'
            columns: ['user_id', 'projet_acquereur_id']
            isOneToOne: false
            referencedRelation: 'projets_acquereurs'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'taches_projet_vendeur_fk'
            columns: ['user_id', 'projet_vendeur_id']
            isOneToOne: false
            referencedRelation: 'projets_vendeurs'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'taches_transaction_echeance_fk'
            columns: ['user_id', 'transaction_echeance_id']
            isOneToOne: false
            referencedRelation: 'transactions_echeances'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      trajets: {
        Row: {
          archived_at: string | null
          created_at: string
          distance: number
          id: string
          motif: string
          tache_id: string | null
          trajet_le: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          distance: number
          id?: string
          motif: string
          tache_id?: string | null
          trajet_le?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          distance?: number
          id?: string
          motif?: string
          tache_id?: string | null
          trajet_le?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'trajets_tache_fk'
            columns: ['user_id', 'tache_id']
            isOneToOne: false
            referencedRelation: 'taches'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      transactions: {
        Row: {
          accord_pret_le: string | null
          acte_le: string | null
          acte_prevu_le: string | null
          annulee_le: string | null
          archived_at: string | null
          bien_id: string
          compromis_le: string | null
          compromis_prevu_le: string | null
          created_at: string
          etape: string
          etape_le: string
          etat: string
          honoraires_encaissement_prevu_le: string | null
          honoraires_encaisses: number | null
          honoraires_encaisses_le: string | null
          honoraires_part: number | null
          honoraires_prevus: number | null
          id: string
          mandat_id: string
          motif_annulation: string | null
          motif_annulation_detail: string
          notaire_acquereur_id: string | null
          notaire_vendeur_id: string | null
          notes: string
          notification_le: string | null
          offre_acceptee_le: string
          offre_id: string | null
          pret_limite_le: string | null
          prix_vente: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          sans_pret: boolean
          updated_at: string
          user_id: string
          vigilance_fonds_le: string | null
          vigilance_fonds_note: string
        }
        ComputedFields: never
        Insert: {
          accord_pret_le?: string | null
          acte_le?: string | null
          acte_prevu_le?: string | null
          annulee_le?: string | null
          archived_at?: string | null
          bien_id: string
          compromis_le?: string | null
          compromis_prevu_le?: string | null
          created_at?: string
          etape?: string
          etape_le?: string
          etat?: string
          honoraires_encaissement_prevu_le?: string | null
          honoraires_encaisses?: number | null
          honoraires_encaisses_le?: string | null
          honoraires_part?: number | null
          honoraires_prevus?: number | null
          id?: string
          mandat_id: string
          motif_annulation?: string | null
          motif_annulation_detail?: string
          notaire_acquereur_id?: string | null
          notaire_vendeur_id?: string | null
          notes?: string
          notification_le?: string | null
          offre_acceptee_le: string
          offre_id?: string | null
          pret_limite_le?: string | null
          prix_vente: number
          projet_acquereur_id?: string | null
          projet_vendeur_id?: string | null
          sans_pret?: boolean
          updated_at?: string
          user_id?: string
          vigilance_fonds_le?: string | null
          vigilance_fonds_note?: string
        }
        Update: {
          accord_pret_le?: string | null
          acte_le?: string | null
          acte_prevu_le?: string | null
          annulee_le?: string | null
          archived_at?: string | null
          bien_id?: string
          compromis_le?: string | null
          compromis_prevu_le?: string | null
          created_at?: string
          etape?: string
          etape_le?: string
          etat?: string
          honoraires_encaissement_prevu_le?: string | null
          honoraires_encaisses?: number | null
          honoraires_encaisses_le?: string | null
          honoraires_part?: number | null
          honoraires_prevus?: number | null
          id?: string
          mandat_id?: string
          motif_annulation?: string | null
          motif_annulation_detail?: string
          notaire_acquereur_id?: string | null
          notaire_vendeur_id?: string | null
          notes?: string
          notification_le?: string | null
          offre_acceptee_le?: string
          offre_id?: string | null
          pret_limite_le?: string | null
          prix_vente?: number
          projet_acquereur_id?: string | null
          projet_vendeur_id?: string | null
          sans_pret?: boolean
          updated_at?: string
          user_id?: string
          vigilance_fonds_le?: string | null
          vigilance_fonds_note?: string
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'transactions_mandat_fk'
            columns: ['user_id', 'mandat_id']
            isOneToOne: false
            referencedRelation: 'mandats'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'transactions_notaire_acquereur_fk'
            columns: ['user_id', 'notaire_acquereur_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'transactions_notaire_vendeur_fk'
            columns: ['user_id', 'notaire_vendeur_id']
            isOneToOne: false
            referencedRelation: 'contacts'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'transactions_offre_fk'
            columns: ['user_id', 'offre_id']
            isOneToOne: false
            referencedRelation: 'offres'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'transactions_projet_acquereur_fk'
            columns: ['user_id', 'projet_acquereur_id']
            isOneToOne: false
            referencedRelation: 'projets_acquereurs'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'transactions_projet_vendeur_fk'
            columns: ['user_id', 'projet_vendeur_id']
            isOneToOne: false
            referencedRelation: 'projets_vendeurs'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      transactions_echeances: {
        Row: {
          archived_at: string | null
          created_at: string
          echeance_le: string
          faite_le: string | null
          id: string
          libelle: string
          nature: string
          note: string
          transaction_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          echeance_le: string
          faite_le?: string | null
          id?: string
          libelle: string
          nature: string
          note?: string
          transaction_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          echeance_le?: string
          faite_le?: string | null
          id?: string
          libelle?: string
          nature?: string
          note?: string
          transaction_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_echeances_transaction_fk'
            columns: ['user_id', 'transaction_id']
            isOneToOne: false
            referencedRelation: 'transactions'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      transactions_pieces: {
        Row: {
          archived_at: string | null
          created_at: string
          detail: string
          id: string
          libelle: string
          note: string
          rang: number
          recue_le: string | null
          transaction_id: string
          updated_at: string
          user_id: string
          vigilance: boolean
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          detail?: string
          id?: string
          libelle: string
          note?: string
          rang?: number
          recue_le?: string | null
          transaction_id: string
          updated_at?: string
          user_id?: string
          vigilance?: boolean
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          detail?: string
          id?: string
          libelle?: string
          note?: string
          rang?: number
          recue_le?: string | null
          transaction_id?: string
          updated_at?: string
          user_id?: string
          vigilance?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_pieces_transaction_fk'
            columns: ['user_id', 'transaction_id']
            isOneToOne: false
            referencedRelation: 'transactions'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      zone_biens: {
        Row: {
          bien_id: string
          user_id: string
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          bien_id: string
          user_id: string
          zone_id: string
        }
        Update: {
          bien_id?: string
          user_id?: string
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'zone_biens_bien_fk'
            columns: ['user_id', 'bien_id']
            isOneToOne: false
            referencedRelation: 'biens'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'zone_biens_zone_fk'
            columns: ['user_id', 'zone_id']
            isOneToOne: false
            referencedRelation: 'zones'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      zones: {
        Row: {
          archived_at: string | null
          cle: string
          commune: string
          contour: Json | null
          contour_a_valider: boolean
          created_at: string
          id: string
          nom: string
          notes: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          cle?: string
          commune?: string
          contour?: Json | null
          contour_a_valider?: boolean
          created_at?: string
          id?: string
          nom: string
          notes?: string
          type: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          cle?: string
          commune?: string
          contour?: Json | null
          contour_a_valider?: boolean
          created_at?: string
          id?: string
          nom?: string
          notes?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accepter_offre: {
        Args: {
          p_accepte_le: string
          p_compromis_prevu_le?: string
          p_honoraires_part?: number
          p_honoraires_prevus?: number
          p_notaire_acquereur?: string
          p_notaire_vendeur?: string
          p_offre: string
        }
        Returns: {
          accord_pret_le: string | null
          acte_le: string | null
          acte_prevu_le: string | null
          annulee_le: string | null
          archived_at: string | null
          bien_id: string
          compromis_le: string | null
          compromis_prevu_le: string | null
          created_at: string
          etape: string
          etape_le: string
          etat: string
          honoraires_encaissement_prevu_le: string | null
          honoraires_encaisses: number | null
          honoraires_encaisses_le: string | null
          honoraires_part: number | null
          honoraires_prevus: number | null
          id: string
          mandat_id: string
          motif_annulation: string | null
          motif_annulation_detail: string
          notaire_acquereur_id: string | null
          notaire_vendeur_id: string | null
          notes: string
          notification_le: string | null
          offre_acceptee_le: string
          offre_id: string | null
          pret_limite_le: string | null
          prix_vente: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          sans_pret: boolean
          updated_at: string
          user_id: string
          vigilance_fonds_le: string | null
          vigilance_fonds_note: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'transactions'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      acquereurs_correspondants: {
        Args: { p_bien: string; p_limite?: number }
        Returns: {
          contact_id: string
          criteres: Json
          prix_propose: number
          projet_acquereur_id: string
          score: number
        }[]
      }
      anonymiser_contact: {
        Args: { p_id: string }
        Returns: {
          accord_appel: string
          accord_appel_date: string | null
          accord_appel_preuve: string
          adresse: string
          anonymise_le: string | null
          archived_at: string | null
          campagne_id: string | null
          civilite: string | null
          client_existant: boolean
          code_postal: string
          collecte_date: string
          collecte_origine: string
          courriels: string[]
          created_at: string
          dernier_contact_le: string
          etiquettes: string[]
          fusionne_dans_id: string | null
          id: string
          nom: string
          nom_tri: string
          notes: string
          opposition_demarchage: boolean
          opposition_demarchage_date: string | null
          prenom: string
          prochaine_action_le: string | null
          raison_sociale: string
          recherche: string
          recommande_par_id: string | null
          roles: string[]
          sans_prochaine_action_le: string | null
          source: string | null
          source_detail: string
          telephones: string[]
          temperature: string | null
          type: string
          updated_at: string
          user_id: string
          ville: string
        }
        SetofOptions: {
          from: '*'
          to: 'contacts'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      automatisation_active: {
        Args: { p_regle: string; p_user: string }
        Returns: boolean
      }
      automatisation_delai: {
        Args: {
          p_cle: string
          p_defaut: number
          p_regle: string
          p_user: string
        }
        Returns: number
      }
      automatisations_lisibles: { Args: { p_valeur: Json }; Returns: boolean }
      automatiser_acte: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      automatiser_estimation: {
        Args: {
          p_bien: string
          p_contact: string
          p_jour: string
          p_projet_vendeur: string
          p_user: string
        }
        Returns: undefined
      }
      automatiser_visite: { Args: { p_tache_id: string }; Returns: undefined }
      biens_correspondants: {
        Args: { p_limite?: number; p_projet: string }
        Returns: {
          bien_id: string
          criteres: Json
          prix_propose: number
          score: number
        }[]
      }
      boucler_tache: {
        Args: {
          p_compte_rendu?: string
          p_id: string
          p_prochaine_automatisation?: string
          p_prochaine_categorie?: string
          p_prochaine_echeance?: string
          p_prochaine_heure?: string
          p_prochaine_motif?: string
          p_prochaine_titre?: string
          p_raison_refus?: string
          p_raison_refus_choix?: string[]
          p_reaction_bien?: string
          p_resultat?: string
          p_sans_prochaine_action?: boolean
          p_suivante_echeance?: string
          p_suivante_rang?: number
          p_temperature?: string
          p_type: string
          p_visite_interet?: string
          p_visite_points_negatifs?: string
          p_visite_points_negatifs_choix?: string[]
          p_visite_points_positifs?: string
          p_visite_suite?: string
        }
        Returns: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'taches'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      campagnes_bilan: {
        Args: Record<PropertyKey, never>
        Returns: {
          annonces: number
          appels: number
          campagne_id: string
          contacts: number
          derniere_activite_le: string
          estimations: number
          mandats: number
          portes: number
          portes_a_revoir: number
          portes_absent: number
          portes_contact_cree: number
          portes_pas_interesse: number
          rendez_vous: number
        }[]
      }
      carte_biens: { Args: Record<PropertyKey, never>; Returns: Json }
      changer_prix_bien: {
        Args: {
          p_id: string
          p_motif?: string
          p_motif_detail?: string
          p_prix: number
        }
        Returns: {
          adresse: string
          adresse_numero: number | null
          adresse_suffixe: string
          annee_construction: number | null
          archived_at: string | null
          categorie: string | null
          chambres: number | null
          charges_annuelles: number | null
          code_postal: string
          commerce_activite: string
          commerce_bail: string
          commerce_loyer: number | null
          commerce_nature: string | null
          complement: string
          constructible: boolean | null
          copropriete: boolean | null
          created_at: string
          date_livraison: string | null
          description: string
          dpe_classe: string | null
          dpe_date: string | null
          dpe_valeur: number | null
          etage: number | null
          etat: string | null
          ges_classe: string | null
          ges_date: string | null
          ges_valeur: number | null
          id: string
          latitude: number | null
          longitude: number | null
          lot: string
          pieces: number | null
          position_source: string | null
          prix: number | null
          programme: string
          recherche: string
          statut: string
          surface: number | null
          surface_terrain: number | null
          taxe_fonciere: number | null
          type: string
          updated_at: string
          user_id: string
          viabilise: boolean | null
          viager_ages: number[]
          viager_bouquet: number | null
          viager_occupation: string | null
          viager_rente: number | null
          ville: string
          zone_id: string | null
        }
        SetofOptions: {
          from: '*'
          to: 'biens'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      changer_temperature_echange: {
        Args: { p_id: string; p_temperature: string }
        Returns: {
          accord_appel: string
          accord_appel_date: string | null
          accord_appel_preuve: string
          adresse: string
          anonymise_le: string | null
          archived_at: string | null
          campagne_id: string | null
          civilite: string | null
          client_existant: boolean
          code_postal: string
          collecte_date: string
          collecte_origine: string
          courriels: string[]
          created_at: string
          dernier_contact_le: string
          etiquettes: string[]
          fusionne_dans_id: string | null
          id: string
          nom: string
          nom_tri: string
          notes: string
          opposition_demarchage: boolean
          opposition_demarchage_date: string | null
          prenom: string
          prochaine_action_le: string | null
          raison_sociale: string
          recherche: string
          recommande_par_id: string | null
          roles: string[]
          sans_prochaine_action_le: string | null
          source: string | null
          source_detail: string
          telephones: string[]
          temperature: string | null
          type: string
          updated_at: string
          user_id: string
          ville: string
        }
        SetofOptions: {
          from: '*'
          to: 'contacts'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cle_voie: { Args: { p_voie: string }; Returns: string }
      cloturer_tache: {
        Args: {
          p_etat: string
          p_id: string
          p_suivante_echeance?: string
          p_suivante_rang?: number
        }
        Returns: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'taches'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      contact_ventes: {
        Args: { p_id: string }
        Returns: {
          derniere_le: string
          en_cours: boolean
          nombre: number
        }[]
      }
      contour_valide: { Args: { p_contour: Json }; Returns: string }
      couper_flux_agenda: {
        Args: Record<PropertyKey, never>
        Returns: {
          adresse_site: string
          created_at: string
          derniere_lecture_le: string | null
          id: string
          jeton: string | null
          jeton_cree_le: string | null
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: '*'
          to: 'agenda_flux'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      creer_tache_automatique: {
        Args: {
          p_bien?: string
          p_categorie: string
          p_cle: string
          p_contact: string
          p_echeance: string
          p_motif: string
          p_priorite: number
          p_projet_acquereur?: string
          p_projet_vendeur?: string
          p_regle: string
          p_titre: string
          p_user: string
        }
        Returns: undefined
      }
      decouper_adresse: {
        Args: { p_adresse: string }
        Returns: {
          numero: number
          suffixe: string
          voie: string
        }[]
      }
      demandes_entrantes_delais: {
        Args: { p_debut: string; p_fin: string }
        Returns: {
          contact_id: string
          personne: string
          projet_acquereur_id: string
          recue_le: string
          repondu_le: string
        }[]
      }
      dernieres_activites: {
        Args: { p_contacts: string[] }
        Returns: {
          annonce_id: string | null
          archived_at: string | null
          bien_id: string | null
          campagne_id: string | null
          compte_rendu: string
          contact_id: string | null
          created_at: string
          date_activite: string
          duree: number | null
          heure: string
          id: string
          porte_numero: string
          porte_resultat: string | null
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          resultat: string | null
          type: string
          updated_at: string
          user_id: string
          visite_interet: string | null
          visite_points_negatifs: string
          visite_points_negatifs_choix: string[]
          visite_points_positifs: string
          visite_suite: string | null
          zone_id: string | null
        }[]
        SetofOptions: {
          from: '*'
          to: 'activites'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      dimanche_de_paques: { Args: { p_annee: number }; Returns: string }
      doublons_contact: {
        Args: {
          p_courriels: string[]
          p_nom: string
          p_sauf?: string
          p_telephones: string[]
        }
        Returns: {
          accord_appel: string
          accord_appel_date: string | null
          accord_appel_preuve: string
          adresse: string
          anonymise_le: string | null
          archived_at: string | null
          campagne_id: string | null
          civilite: string | null
          client_existant: boolean
          code_postal: string
          collecte_date: string
          collecte_origine: string
          courriels: string[]
          created_at: string
          dernier_contact_le: string
          etiquettes: string[]
          fusionne_dans_id: string | null
          id: string
          nom: string
          nom_tri: string
          notes: string
          opposition_demarchage: boolean
          opposition_demarchage_date: string | null
          prenom: string
          prochaine_action_le: string | null
          raison_sociale: string
          recherche: string
          recommande_par_id: string | null
          roles: string[]
          sans_prochaine_action_le: string | null
          source: string | null
          source_detail: string
          telephones: string[]
          temperature: string | null
          type: string
          updated_at: string
          user_id: string
          ville: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'contacts'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      effacer_textes_contact: {
        Args: { p_fiches: string[] }
        Returns: undefined
      }
      effort_hebdomadaire: {
        Args: { p_semaines?: number }
        Returns: {
          appels: number
          contacts: number
          estimations: number
          minutes_administratif: number
          minutes_prospection: number
          minutes_rendez_vous: number
          minutes_suivi: number
          minutes_visites: number
          portes: number
          sans_duree: number
          semaine: string
        }[]
      }
      envoyer_compte_rendu_vendeur: {
        Args: {
          p_canal: string
          p_depuis: string
          p_mandat: string
          p_nb_visites?: number
          p_texte: string
        }
        Returns: {
          activite_id: string | null
          archived_at: string | null
          canal: string
          created_at: string
          depuis: string
          envoye_le: string
          id: string
          mandat_id: string
          nb_visites: number
          texte: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'mandats_comptes_rendus'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      espace_photos: {
        Args: Record<PropertyKey, never>
        Returns: {
          octets: number
          photos: number
        }[]
      }
      est_jour_non_ouvre: { Args: { p_jour: string }; Returns: boolean }
      etiquettes_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          etiquette: string
          nombre: number
        }[]
      }
      fiches_inactives: {
        Args: { p_avant: string; p_limite?: number }
        Returns: {
          archived_at: string
          civilite: string
          dernier_contact_le: string
          derniere_vente_le: string
          id: string
          nom: string
          prenom: string
          prochaine_action_le: string
          raison_sociale: string
          roles: string[]
          source: string
          total: number
          type: string
          vente_en_cours: boolean
          ventes: number
        }[]
      }
      fin_retractation_mandat: {
        Args: { p_signature: string }
        Returns: string
      }
      flux_agenda: { Args: { p_jeton: string }; Returns: Json }
      fusionner_contacts: {
        Args: { p_absorbe: string; p_garde: string; p_valeurs: Json }
        Returns: {
          accord_appel: string
          accord_appel_date: string | null
          accord_appel_preuve: string
          adresse: string
          anonymise_le: string | null
          archived_at: string | null
          campagne_id: string | null
          civilite: string | null
          client_existant: boolean
          code_postal: string
          collecte_date: string
          collecte_origine: string
          courriels: string[]
          created_at: string
          dernier_contact_le: string
          etiquettes: string[]
          fusionne_dans_id: string | null
          id: string
          nom: string
          nom_tri: string
          notes: string
          opposition_demarchage: boolean
          opposition_demarchage_date: string | null
          prenom: string
          prochaine_action_le: string | null
          raison_sociale: string
          recherche: string
          recommande_par_id: string | null
          roles: string[]
          sans_prochaine_action_le: string | null
          source: string | null
          source_detail: string
          telephones: string[]
          temperature: string | null
          type: string
          updated_at: string
          user_id: string
          ville: string
        }
        SetofOptions: {
          from: '*'
          to: 'contacts'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generer_checklist_mandat: {
        Args: { p_avec_echeances: boolean; p_mandat: string }
        Returns: undefined
      }
      generer_echeancier_transaction: {
        Args: { p_transaction: string }
        Returns: undefined
      }
      generer_pieces_transaction: {
        Args: { p_transaction: string }
        Returns: undefined
      }
      initialiser_modeles_checklists: {
        Args: { p_user: string }
        Returns: undefined
      }
      initialiser_modeles_messages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      jour_ouvrable: { Args: { p_jour: string }; Returns: string }
      mandats_a_echeance: {
        Args: { p_aujourdhui?: string; p_limite?: number }
        Returns: {
          bien_id: string
          contact_id: string
          date_fin: string
          jours: number
          mandat_id: string
          palier: number
          premier: boolean
          projet_vendeur_id: string
          total: number
        }[]
      }
      mandats_checklist_en_retard: {
        Args: { p_aujourdhui?: string; p_limite?: number }
        Returns: {
          bien_id: string
          contact_id: string
          libelles: string[]
          mandat_id: string
          nombre: number
          premiere_echeance: string
          total: number
        }[]
      }
      mandats_sans_nouvelles: {
        Args: { p_aujourdhui?: string; p_jours?: number; p_limite?: number }
        Returns: {
          bien_id: string
          contact_id: string
          derniere_nouvelle_le: string
          mandat_id: string
          projet_vendeur_id: string
          sans_nouvelles_depuis: string
          total: number
        }[]
      }
      manques_annonce: { Args: { p_mandat: string }; Returns: string[] }
      modele_checklist_conseille: {
        Args: { p_modele: string }
        Returns: {
          condition: string
          controle: string
          delai_jours: number
          detail: string
          libelle: string
          rang: number
          vigilance: boolean
        }[]
      }
      modele_pieces_transaction: {
        Args: {
          p_categorie: string
          p_commerce_nature: string
          p_copropriete: boolean
          p_sans_pret: boolean
          p_type: string
        }
        Returns: {
          detail: string
          libelle: string
          rang: number
          vigilance: boolean
        }[]
      }
      modeles_messages_conseilles: {
        Args: Record<PropertyKey, never>
        Returns: {
          canal: string
          nom: string
          objet: string
          prospection: boolean
          rang: number
          texte: string
          usage: string
        }[]
      }
      motif_echeance_transaction: {
        Args: { p_nature: string }
        Returns: string
      }
      normaliser_recherche: { Args: { texte: string }; Returns: string }
      objectifs_donnees_reelles: {
        Args: Record<PropertyKey, never>
        Returns: {
          contacts: number
          debut: string
          estimations: number
          fin: string
          mandats: number
          premiere_donnee: string
          ventes: number
        }[]
      }
      ordonner_photos_bien: {
        Args: { p_bien_id: string; p_ids: string[] }
        Returns: undefined
      }
      piece_concerne_vente: {
        Args: {
          p_categorie: string
          p_commerce_nature: string
          p_condition: string
          p_copropriete: boolean
          p_sans_pret: boolean
          p_type: string
        }
        Returns: boolean
      }
      pige_noter_appel: {
        Args: {
          p_annonce: string
          p_compte_rendu?: string
          p_rappel_le?: string
          p_reponse: string
        }
        Returns: {
          adresse: string
          appels: number
          archived_at: string | null
          campagne_id: string | null
          contact_id: string | null
          created_at: string
          dernier_appel_le: string | null
          id: string
          lien: string
          notes: string
          premier_appel_le: string | null
          prix: number | null
          rappel_le: string | null
          reponse: string
          type_bien: string
          updated_at: string
          user_id: string
          ville: string
          zone_id: string | null
        }
        SetofOptions: {
          from: '*'
          to: 'annonces_pige'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pilotage_dossiers: {
        Args: { p_visites_depuis?: string }
        Returns: {
          bien_id: string
          compromis_le: string
          encaisse: number
          encaisse_le: string
          encaissement_prevu_le: string
          estime_le: string
          etat: string
          etat_le: string
          fin_le: string
          genre: string
          honoraires: number
          id: string
          le: string
          mandat_le: string
          motif: string
          nombre: number
          part: number
          personne: string
          prevu_le: string
          titre: string
          type: string
          vendu: boolean
        }[]
      }
      planifier_compte_rendu_vendeur: {
        Args: { p_echeance: string; p_mandat: string }
        Returns: undefined
      }
      planifier_tache_checklist: {
        Args: { p_ligne: string }
        Returns: undefined
      }
      planifier_tache_echeance: {
        Args: { p_echeance: string }
        Returns: undefined
      }
      planifier_visite: {
        Args: {
          p_bien: string
          p_duree?: number
          p_echeance: string
          p_heure: string
          p_lieu?: string
          p_motif?: string
          p_projet: string
          p_titre?: string
        }
        Returns: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'taches'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      point_dans_contour: {
        Args: { p_contour: Json; p_latitude: number; p_longitude: number }
        Returns: boolean
      }
      projets_sans_activite: {
        Args: { p_aujourdhui?: string; p_jours?: number; p_limite?: number }
        Returns: {
          bien_id: string
          calme_depuis: string
          contact_id: string
          derniere_activite_le: string
          etape: string
          genre: string
          projet_id: string
          total: number
        }[]
      }
      proposer_bien_correspondant: {
        Args: {
          p_bien: string
          p_motif?: string
          p_projet: string
          p_titre?: string
        }
        Returns: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'taches'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      rapprochement_marge: { Args: Record<PropertyKey, never>; Returns: number }
      rapprochement_score: {
        Args: {
          b: Omit<
            Database['public']['Tables']['biens']['Row'],
            Database['public']['Tables']['biens']['ComputedFields']
          >
          p: Omit<
            Database['public']['Tables']['projets_acquereurs']['Row'],
            Database['public']['Tables']['projets_acquereurs']['ComputedFields']
          >
          p_marge: number
        }
        Returns: Json
      }
      rapprochements_nouveaux: {
        Args: { p_aujourdhui: string; p_limite?: number }
        Returns: {
          ancien_prix: number
          bien_id: string
          contact_id: string
          evenement: string
          evenement_le: string
          prix_propose: number
          projet_acquereur_id: string
          score: number
          total: number
        }[]
      }
      recalculer_bien: { Args: { p_bien: string }; Returns: undefined }
      recalculer_zone: { Args: { p_zone: string }; Returns: undefined }
      recommandations: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_id: string
          mandats: number
          personne: string
          prescripteur: string
          prescripteur_id: string
          recommande_le: string
          remercie: boolean
          ventes: number
        }[]
      }
      regenerer_jeton_agenda: {
        Args: { p_adresse_site: string }
        Returns: {
          adresse_site: string
          created_at: string
          derniere_lecture_le: string | null
          id: string
          jeton: string | null
          jeton_cree_le: string | null
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: '*'
          to: 'agenda_flux'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      regle_automatisation_connue: {
        Args: { p_regle: string }
        Returns: boolean
      }
      retablir_modele_checklist: { Args: { p_modele: string }; Returns: number }
      retablir_modele_message: {
        Args: { p_id: string }
        Returns: {
          archived_at: string | null
          canal: string
          created_at: string
          id: string
          nom: string
          objet: string
          prospection: boolean
          texte: string
          updated_at: string
          usage: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'modeles_messages'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      retirer_tache_qualification: {
        Args: { p_projet: string }
        Returns: undefined
      }
      revue_dossiers: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_id: string
          derniere_activite: string
          etape: string
          etape_le: string
          genre: string
          id: string
          personne: string
          prochaine_action: string
          titre: string
        }[]
      }
      rue_de_l_adresse: {
        Args: { p_user: string; p_ville: string; p_voie: string }
        Returns: string
      }
      segments_se_touchent: {
        Args: {
          x1: number
          x2: number
          x3: number
          x4: number
          y1: number
          y2: number
          y3: number
          y4: number
        }
        Returns: boolean
      }
      signer_mandat: {
        Args: {
          p_date_debut?: string
          p_date_fin?: string
          p_date_signature: string
          p_demande_expresse?: boolean
          p_duree_mois?: number
          p_honoraires_charge?: string
          p_honoraires_montant?: number
          p_honoraires_pourcentage?: number
          p_hors_etablissement?: boolean
          p_notes?: string
          p_numero?: string
          p_prix_vente: number
          p_projet: string
          p_reconduction?: boolean
          p_type: string
        }
        Returns: {
          archived_at: string | null
          bien_id: string
          created_at: string
          date_debut: string | null
          date_fin: string | null
          date_signature: string
          demande_expresse: boolean
          demande_expresse_le: string | null
          duree_mois: number | null
          etat: string
          etat_le: string | null
          honoraires_charge: string
          honoraires_montant: number | null
          honoraires_pourcentage: number | null
          hors_etablissement: boolean
          id: string
          notes: string
          numero: string
          prix_vente: number
          projet_vendeur_id: string | null
          reconduction: boolean
          type: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'mandats'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      sortir_projet_acquereur: {
        Args: {
          p_etat: string
          p_id: string
          p_motif_perte?: string
          p_motif_perte_detail?: string
          p_recontacter_le?: string
          p_relance_motif?: string
          p_relance_titre?: string
        }
        Returns: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'taches'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      sortir_projet_vendeur: {
        Args: {
          p_etat: string
          p_id: string
          p_mandat_ailleurs_fin?: string
          p_motif_perte?: string
          p_motif_perte_detail?: string
          p_recontacter_le?: string
          p_relance_le?: string
          p_relance_motif?: string
          p_relance_titre?: string
        }
        Returns: {
          archived_at: string | null
          automatisation: string | null
          automatisation_cle: string | null
          bien_id: string | null
          categorie: string
          cloturee_le: string | null
          compte_rendu_mandat_id: string | null
          contact_id: string | null
          created_at: string
          duree: number | null
          echeance: string
          etat: string
          heure: string | null
          id: string
          lieu: string
          mandat_checklist_id: string | null
          motif: string
          priorite: number
          projet_acquereur_id: string | null
          projet_vendeur_id: string | null
          recurrence: string | null
          recurrence_ancre: string | null
          recurrence_rang: number
          revue_semaine: boolean
          titre: string
          transaction_echeance_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'taches'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      sources_prospection: {
        Args: { p_debut: string; p_fin: string }
        Returns: {
          contacts: number
          honoraires: number
          mandats: number
          source: string
          ventes: number
        }[]
      }
      supprimer_contact_definitivement: {
        Args: { p_id: string }
        Returns: number
      }
      transactions_echeances_proches: {
        Args: { p_aujourdhui?: string; p_jours?: number; p_limite?: number }
        Returns: {
          bien_id: string
          contact_id: string
          echeance_id: string
          echeance_le: string
          jours: number
          libelle: string
          nature: string
          total: number
          transaction_id: string
        }[]
      }
      usage_supabase: {
        Args: Record<PropertyKey, never>
        Returns: {
          base_octets: number
          fichiers: number
          fichiers_octets: number
        }[]
      }
      vendeurs_sans_compte_rendu: {
        Args: { p_jours?: number }
        Returns: {
          bien_id: string
          contact_id: string
          dernier_le: string
          mandat_id: string
          titre: string
          vendeur: string
        }[]
      }
      vider_donnees_test: { Args: Record<PropertyKey, never>; Returns: number }
      zone_apercu: {
        Args: { p_contour: Json }
        Returns: {
          biens: number
          chevauchements: Json
          contacts: number
          mandats: number
          rues: number
        }[]
      }
      zone_rue_biens: {
        Args: { p_zone: string }
        Returns: {
          adresse: string
          adresse_numero: number
          adresse_suffixe: string
          bien_id: string
          complement: string
          dernier_echange_le: string
          dernier_echange_texte: string
          dernier_echange_type: string
          etage: number
          statut: string
          type: string
          ville: string
        }[]
      }
      zone_rues: {
        Args: { p_zone: string }
        Returns: {
          biens_dans_la_zone: number
          biens_de_la_rue: number
          commune: string
          nom: string
          rue_id: string
        }[]
      }
      zones_synthese: {
        Args: Record<PropertyKey, never>
        Returns: {
          biens: number
          contacts: number
          derniere_action_le: string
          derniere_action_type: string
          mandats: number
          par_statut: Json
          ventes: number
          zone_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
