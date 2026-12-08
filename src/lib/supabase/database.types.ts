export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      crop_neighbors: {
        Row: {
          crop_pk: number
          note: string | null
          other_crop_pk: number
          relation: Database["public"]["Enums"]["neighbor_relation"]
        }
        ComputedFields: never
        Insert: {
          crop_pk: number
          note?: string | null
          other_crop_pk: number
          relation: Database["public"]["Enums"]["neighbor_relation"]
        }
        Update: {
          crop_pk?: number
          note?: string | null
          other_crop_pk?: number
          relation?: Database["public"]["Enums"]["neighbor_relation"]
        }
        Relationships: [
          {
            foreignKeyName: "crop_neighbors_crop_pk_fkey"
            columns: ["crop_pk"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
          {
            foreignKeyName: "crop_neighbors_other_crop_pk_fkey"
            columns: ["other_crop_pk"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
        ]
      }
      crop_profiles: {
        Row: {
          app_category: Database["public"]["Enums"]["app_category"]
          care_months: number[]
          crop_pk: number
          depth_cm: number | null
          difficulty: Database["public"]["Enums"]["difficulty"] | null
          drying_months: number[]
          frost_hardiness: string | null
          growth_stages: NonNullable<Json>
          harvest_months: number[]
          icon: string
          is_common: boolean
          months_source: string
          reviewed: boolean
          rotation_group: Database["public"]["Enums"]["rotation_group"] | null
          rotation_pause_years: number
          row_spacing_cm: number | null
          short_description: string | null
          slug: string
          sow_months: number[]
          spacing_cm: number | null
          steps: NonNullable<Json>
          tips: NonNullable<Json>
          updated_at: string
          yield_kg_per_m2: number | null
        }
        ComputedFields: never
        Insert: {
          app_category?: Database["public"]["Enums"]["app_category"]
          care_months?: number[]
          crop_pk: number
          depth_cm?: number | null
          difficulty?: Database["public"]["Enums"]["difficulty"] | null
          drying_months?: number[]
          frost_hardiness?: string | null
          growth_stages?: NonNullable<Json>
          harvest_months?: number[]
          icon?: string
          is_common?: boolean
          months_source?: string
          reviewed?: boolean
          rotation_group?: Database["public"]["Enums"]["rotation_group"] | null
          rotation_pause_years?: number
          row_spacing_cm?: number | null
          short_description?: string | null
          slug: string
          sow_months?: number[]
          spacing_cm?: number | null
          steps?: NonNullable<Json>
          tips?: NonNullable<Json>
          updated_at?: string
          yield_kg_per_m2?: number | null
        }
        Update: {
          app_category?: Database["public"]["Enums"]["app_category"]
          care_months?: number[]
          crop_pk?: number
          depth_cm?: number | null
          difficulty?: Database["public"]["Enums"]["difficulty"] | null
          drying_months?: number[]
          frost_hardiness?: string | null
          growth_stages?: NonNullable<Json>
          harvest_months?: number[]
          icon?: string
          is_common?: boolean
          months_source?: string
          reviewed?: boolean
          rotation_group?: Database["public"]["Enums"]["rotation_group"] | null
          rotation_pause_years?: number
          row_spacing_cm?: number | null
          short_description?: string | null
          slug?: string
          sow_months?: number[]
          spacing_cm?: number | null
          steps?: NonNullable<Json>
          tips?: NonNullable<Json>
          updated_at?: string
          yield_kg_per_m2?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crop_profiles_crop_pk_fkey"
            columns: ["crop_pk"]
            isOneToOne: true
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
        ]
      }
      garden_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          created_by: string
          expires_at: string
          garden_id: string
          id: string
          role: Database["public"]["Enums"]["garden_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by: string
          expires_at?: string
          garden_id: string
          id?: string
          role?: Database["public"]["Enums"]["garden_role"]
          token: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          garden_id?: string
          id?: string
          role?: Database["public"]["Enums"]["garden_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "garden_invites_garden_id_fkey"
            columns: ["garden_id"]
            isOneToOne: false
            referencedRelation: "gardens"
            referencedColumns: ["id"]
          },
        ]
      }
      garden_items: {
        Row: {
          confirmed: boolean
          created_at: string
          garden_id: string
          geometry: Json | null
          id: string
          kind: Database["public"]["Enums"]["item_kind"]
          length: number
          name: string
          needs_check: boolean
          plantable: boolean
          rotation: number
          source: Database["public"]["Enums"]["item_source"]
          updated_at: string
          width: number
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean
          created_at?: string
          garden_id: string
          geometry?: Json | null
          id?: string
          kind: Database["public"]["Enums"]["item_kind"]
          length?: number
          name: string
          needs_check?: boolean
          plantable?: boolean
          rotation?: number
          source?: Database["public"]["Enums"]["item_source"]
          updated_at?: string
          width?: number
          x?: number
          y?: number
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          garden_id?: string
          geometry?: Json | null
          id?: string
          kind?: Database["public"]["Enums"]["item_kind"]
          length?: number
          name?: string
          needs_check?: boolean
          plantable?: boolean
          rotation?: number
          source?: Database["public"]["Enums"]["item_source"]
          updated_at?: string
          width?: number
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "garden_items_garden_id_fkey"
            columns: ["garden_id"]
            isOneToOne: false
            referencedRelation: "gardens"
            referencedColumns: ["id"]
          },
        ]
      }
      garden_members: {
        Row: {
          created_at: string
          garden_id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["garden_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          garden_id: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["garden_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          garden_id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["garden_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "garden_members_garden_id_fkey"
            columns: ["garden_id"]
            isOneToOne: false
            referencedRelation: "gardens"
            referencedColumns: ["id"]
          },
        ]
      }
      gardens: {
        Row: {
          boundary_approximate: boolean
          created_at: string
          garden_type: Database["public"]["Enums"]["garden_type"] | null
          id: string
          lat: number | null
          length_m: number
          lon: number | null
          municipality: string | null
          name: string
          north_rotation: number
          origin: Json | null
          outline: Json | null
          parcels: NonNullable<Json>
          postcode: string | null
          region: string | null
          setup_dismissed: boolean
          share_token: string | null
          size_category: Database["public"]["Enums"]["garden_size"] | null
          updated_at: string
          user_id: string
          width_m: number
        }
        ComputedFields: never
        Insert: {
          boundary_approximate?: boolean
          created_at?: string
          garden_type?: Database["public"]["Enums"]["garden_type"] | null
          id?: string
          lat?: number | null
          length_m?: number
          lon?: number | null
          municipality?: string | null
          name: string
          north_rotation?: number
          origin?: Json | null
          outline?: Json | null
          parcels?: NonNullable<Json>
          postcode?: string | null
          region?: string | null
          setup_dismissed?: boolean
          share_token?: string | null
          size_category?: Database["public"]["Enums"]["garden_size"] | null
          updated_at?: string
          user_id: string
          width_m?: number
        }
        Update: {
          boundary_approximate?: boolean
          created_at?: string
          garden_type?: Database["public"]["Enums"]["garden_type"] | null
          id?: string
          lat?: number | null
          length_m?: number
          lon?: number | null
          municipality?: string | null
          name?: string
          north_rotation?: number
          origin?: Json | null
          outline?: Json | null
          parcels?: NonNullable<Json>
          postcode?: string | null
          region?: string | null
          setup_dismissed?: boolean
          share_token?: string | null
          size_category?: Database["public"]["Enums"]["garden_size"] | null
          updated_at?: string
          user_id?: string
          width_m?: number
        }
        Relationships: []
      }
      holidays: {
        Row: {
          day: number
          month: number
          name: string
        }
        ComputedFields: never
        Insert: {
          day: number
          month: number
          name: string
        }
        Update: {
          day?: number
          month?: number
          name?: string
        }
        Relationships: []
      }
      journal_entries: {
        Row: {
          client_id: string | null
          created_at: string
          crop_pk: number | null
          from_task_id: string | null
          garden_id: string | null
          garden_item_id: string | null
          harvest_kg: number | null
          id: string
          occurred_at: string
          photos: string[]
          text: string
          type: Database["public"]["Enums"]["journal_type"]
          user_id: string
          weather: Json | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          crop_pk?: number | null
          from_task_id?: string | null
          garden_id?: string | null
          garden_item_id?: string | null
          harvest_kg?: number | null
          id?: string
          occurred_at?: string
          photos?: string[]
          text: string
          type: Database["public"]["Enums"]["journal_type"]
          user_id: string
          weather?: Json | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          crop_pk?: number | null
          from_task_id?: string | null
          garden_id?: string | null
          garden_item_id?: string | null
          harvest_kg?: number | null
          id?: string
          occurred_at?: string
          photos?: string[]
          text?: string
          type?: Database["public"]["Enums"]["journal_type"]
          user_id?: string
          weather?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_crop_pk_fkey"
            columns: ["crop_pk"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
          {
            foreignKeyName: "journal_entries_from_task_id_fkey"
            columns: ["from_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_garden_id_fkey"
            columns: ["garden_id"]
            isOneToOne: false
            referencedRelation: "gardens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_garden_item_id_fkey"
            columns: ["garden_item_id"]
            isOneToOne: false
            referencedRelation: "garden_items"
            referencedColumns: ["id"]
          },
        ]
      }
      name_days: {
        Row: {
          day: number
          month: number
          names: string
        }
        ComputedFields: never
        Insert: {
          day: number
          month: number
          names: string
        }
        Update: {
          day?: number
          month?: number
          names?: string
        }
        Relationships: []
      }
      plantings: {
        Row: {
          created_at: string
          crop_pk: number
          garden_item_id: string
          id: string
          plant_count: number | null
          planted_on: string | null
          season: Database["public"]["Enums"]["season"]
          stage: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crop_pk: number
          garden_item_id: string
          id?: string
          plant_count?: number | null
          planted_on?: string | null
          season: Database["public"]["Enums"]["season"]
          stage?: string | null
          year: number
        }
        Update: {
          created_at?: string
          crop_pk?: number
          garden_item_id?: string
          id?: string
          plant_count?: number | null
          planted_on?: string | null
          season?: Database["public"]["Enums"]["season"]
          stage?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "plantings_crop_pk_fkey"
            columns: ["crop_pk"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
          {
            foreignKeyName: "plantings_garden_item_id_fkey"
            columns: ["garden_item_id"]
            isOneToOne: false
            referencedRelation: "garden_items"
            referencedColumns: ["id"]
          },
        ]
      }
      preferences: {
        Row: {
          calendar_layers: string[]
          channel_email: boolean
          channel_push: boolean
          digest_time: string
          font_size: string
          notify_drought: boolean
          notify_frost: boolean
          notify_nameday: boolean
          notify_storm: boolean
          notify_tasks: boolean
          quiet_from: string
          quiet_hours_enabled: boolean
          quiet_to: string
          selected_garden_id: string | null
          temp_unit: string
          theme: Database["public"]["Enums"]["theme_pref"]
          updated_at: string
          user_id: string
          week_start: number
        }
        ComputedFields: never
        Insert: {
          calendar_layers?: string[]
          channel_email?: boolean
          channel_push?: boolean
          digest_time?: string
          font_size?: string
          notify_drought?: boolean
          notify_frost?: boolean
          notify_nameday?: boolean
          notify_storm?: boolean
          notify_tasks?: boolean
          quiet_from?: string
          quiet_hours_enabled?: boolean
          quiet_to?: string
          selected_garden_id?: string | null
          temp_unit?: string
          theme?: Database["public"]["Enums"]["theme_pref"]
          updated_at?: string
          user_id: string
          week_start?: number
        }
        Update: {
          calendar_layers?: string[]
          channel_email?: boolean
          channel_push?: boolean
          digest_time?: string
          font_size?: string
          notify_drought?: boolean
          notify_frost?: boolean
          notify_nameday?: boolean
          notify_storm?: boolean
          notify_tasks?: boolean
          quiet_from?: string
          quiet_hours_enabled?: boolean
          quiet_to?: string
          selected_garden_id?: string | null
          temp_unit?: string
          theme?: Database["public"]["Enums"]["theme_pref"]
          updated_at?: string
          user_id?: string
          week_start?: number
        }
        Relationships: [
          {
            foreignKeyName: "preferences_selected_garden_fk"
            columns: ["selected_garden_id"]
            isOneToOne: false
            referencedRelation: "gardens"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          experience: Database["public"]["Enums"]["experience_level"] | null
          first_name: string
          id: string
          last_name: string
          nickname: string | null
          onboarding_completed: boolean
          onboarding_step: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          experience?: Database["public"]["Enums"]["experience_level"] | null
          first_name?: string
          id: string
          last_name?: string
          nickname?: string | null
          onboarding_completed?: boolean
          onboarding_step?: number
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          experience?: Database["public"]["Enums"]["experience_level"] | null
          first_name?: string
          id?: string
          last_name?: string
          nickname?: string | null
          onboarding_completed?: boolean
          onboarding_step?: number
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          created_at: string
          crop_pk: number | null
          date: string
          done: boolean
          done_at: string | null
          garden_id: string | null
          garden_item_id: string | null
          id: string
          meta: string | null
          source: Database["public"]["Enums"]["task_source"]
          source_key: string | null
          title: string
          type: Database["public"]["Enums"]["task_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crop_pk?: number | null
          date: string
          done?: boolean
          done_at?: string | null
          garden_id?: string | null
          garden_item_id?: string | null
          id?: string
          meta?: string | null
          source?: Database["public"]["Enums"]["task_source"]
          source_key?: string | null
          title: string
          type?: Database["public"]["Enums"]["task_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          crop_pk?: number | null
          date?: string
          done?: boolean
          done_at?: string | null
          garden_id?: string | null
          garden_item_id?: string | null
          id?: string
          meta?: string | null
          source?: Database["public"]["Enums"]["task_source"]
          source_key?: string | null
          title?: string
          type?: Database["public"]["Enums"]["task_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_crop_pk_fkey"
            columns: ["crop_pk"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
          {
            foreignKeyName: "tasks_garden_id_fkey"
            columns: ["garden_id"]
            isOneToOne: false
            referencedRelation: "gardens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_garden_item_id_fkey"
            columns: ["garden_item_id"]
            isOneToOne: false
            referencedRelation: "garden_items"
            referencedColumns: ["id"]
          },
        ]
      }
      tips: {
        Row: {
          body: string
          created_at: string
          crop_pks: number[]
          difficulty: Database["public"]["Enums"]["difficulty"]
          id: string
          months: number[]
          perex: string
          read_minutes: number
          slug: string
          source: string | null
          steps: NonNullable<Json>
          title: string
          topic: string
          weather_trigger: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          crop_pks?: number[]
          difficulty?: Database["public"]["Enums"]["difficulty"]
          id?: string
          months?: number[]
          perex: string
          read_minutes?: number
          slug: string
          source?: string | null
          steps?: NonNullable<Json>
          title: string
          topic: string
          weather_trigger?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          crop_pks?: number[]
          difficulty?: Database["public"]["Enums"]["difficulty"]
          id?: string
          months?: number[]
          perex?: string
          read_minutes?: number
          slug?: string
          source?: string | null
          steps?: NonNullable<Json>
          title?: string
          topic?: string
          weather_trigger?: string | null
        }
        Relationships: []
      }
      user_crops: {
        Row: {
          crop_pk: number
          favorite: boolean
          growing: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          crop_pk: number
          favorite?: boolean
          growing?: boolean
          user_id: string
        }
        Update: {
          crop_pk?: number
          favorite?: boolean
          growing?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_crops_crop_pk_fkey"
            columns: ["crop_pk"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["crop_pk"]
          },
        ]
      }
      user_tips: {
        Row: {
          saved: boolean
          tip_id: string
          tried: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          saved?: boolean
          tip_id: string
          tried?: boolean
          user_id: string
        }
        Update: {
          saved?: boolean
          tip_id?: string
          tried?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_tips_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "tips"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      crop_protection: {
        Row: {
          crop_pk: number | null
          id: number | null
          prevention: string | null
          problem: string | null
          source_url: string | null
          symptoms: string | null
        }
        ComputedFields: never
        Insert: {
          crop_pk?: number | null
          id?: number | null
          prevention?: string | null
          problem?: string | null
          source_url?: string | null
          symptoms?: string | null
        }
        Update: {
          crop_pk?: number | null
          id?: number | null
          prevention?: string | null
          problem?: string | null
          source_url?: string | null
          symptoms?: string | null
        }
        Relationships: []
      }
      crop_sources: {
        Row: {
          crop_pk: number | null
          id: number | null
          organization: string | null
          topic: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          crop_pk?: number | null
          id?: number | null
          organization?: string | null
          topic?: string | null
          url?: string | null
        }
        Update: {
          crop_pk?: number | null
          id?: number | null
          organization?: string | null
          topic?: string | null
          url?: string | null
        }
        Relationships: []
      }
      crop_storage: {
        Row: {
          crop_pk: number | null
          id: number | null
          relative_humidity_pct: string | null
          shelf_life: string | null
          source_url: string | null
          temperature_c: string | null
          usage: string | null
        }
        ComputedFields: never
        Insert: {
          crop_pk?: number | null
          id?: number | null
          relative_humidity_pct?: string | null
          shelf_life?: string | null
          source_url?: string | null
          temperature_c?: string | null
          usage?: string | null
        }
        Update: {
          crop_pk?: number | null
          id?: number | null
          relative_humidity_pct?: string | null
          shelf_life?: string | null
          source_url?: string | null
          temperature_c?: string | null
          usage?: string | null
        }
        Relationships: []
      }
      crops: {
        Row: {
          care_months: number[] | null
          category: Database["public"]["Enums"]["app_category"] | null
          crop_pk: number | null
          depth_cm: number | null
          difficulty: Database["public"]["Enums"]["difficulty"] | null
          drying_months: number[] | null
          edible_part: string | null
          encyclopedia_category: string | null
          family: string | null
          frost_hardiness: string | null
          germination_days: string | null
          growth_stages: Json | null
          harvest_days: string | null
          harvest_months: number[] | null
          icon: string | null
          is_common: boolean | null
          latin_name: string | null
          legacy_id: string | null
          months_source: string | null
          name: string | null
          ph_max: string | null
          ph_min: string | null
          research_status: string | null
          reviewed: boolean | null
          rotation_group: Database["public"]["Enums"]["rotation_group"] | null
          rotation_pause_years: number | null
          row_spacing_cm: number | null
          short_description: string | null
          site: string | null
          slug: string | null
          soil: string | null
          sow_months: number[] | null
          sowing_text: string | null
          spacing_cm: number | null
          steps: Json | null
          temperature_c: string | null
          tips: Json | null
          watering: string | null
          yield_kg_per_m2: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_garden_invite: { Args: { p_token: string }; Returns: string }
      create_garden_invite: {
        Args: {
          p_garden: string
          p_role: Database["public"]["Enums"]["garden_role"]
          p_ttl?: string
        }
        Returns: string
      }
      encyclopedia_submit: {
        Args: { p_crop: number; p_payload: Json }
        Returns: number
      }
      get_garden_invite: {
        Args: { p_token: string }
        Returns: {
          garden_id: string
          garden_name: string
          owner_name: string
          role: Database["public"]["Enums"]["garden_role"]
          valid: boolean
        }[]
      }
      leave_garden: { Args: { p_garden: string }; Returns: undefined }
      list_garden_invites: {
        Args: { p_garden: string }
        Returns: {
          created_at: string
          expires_at: string
          id: string
          role: Database["public"]["Enums"]["garden_role"]
          token: string
        }[]
      }
      list_garden_members: {
        Args: { p_garden: string }
        Returns: {
          created_at: string
          name: string
          role: Database["public"]["Enums"]["garden_role"]
          user_id: string
        }[]
      }
      my_sessions: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          ip: string
          last_active: string
          user_agent: string
        }[]
      }
      remove_garden_member: {
        Args: { p_garden: string; p_user: string }
        Returns: undefined
      }
      revoke_garden_invite: { Args: { p_id: string }; Returns: undefined }
      revoke_session: { Args: { session_id: string }; Returns: undefined }
    }
    Enums: {
      app_category: "vegetable" | "fruit" | "herb" | "flower"
      difficulty: "easy" | "medium" | "hard"
      experience_level: "beginner" | "intermediate" | "advanced"
      garden_role: "viewer" | "editor"
      garden_size: "lt50" | "50_200" | "200_500" | "gt500"
      garden_type: "house" | "cottage" | "allotment" | "balcony"
      item_kind:
        | "bed"
        | "raised_bed"
        | "greenhouse"
        | "cold_frame"
        | "gazebo"
        | "pool"
        | "pond"
        | "terrace"
        | "shed"
        | "rain_barrel"
        | "fruit_tree"
        | "compost"
        | "sandpit"
        | "path"
        | "house"
        | "lawn"
        | "fire_pit"
        | "custom"
      item_source: "manual" | "cadastre" | "detected"
      journal_type: "sow" | "harvest" | "care" | "observe"
      neighbor_relation: "good" | "bad"
      rotation_group:
        | "brassica"
        | "fruiting"
        | "root"
        | "legume"
        | "allium"
        | "leafy"
        | "perennial"
        | "other"
      season: "spring" | "summer" | "autumn" | "winter"
      task_source: "catalog" | "crop" | "weather" | "custom"
      task_type: "sow" | "harvest" | "care" | "observe" | "work" | "custom"
      theme_pref: "system" | "light" | "dark"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_category: ["vegetable", "fruit", "herb", "flower"],
      difficulty: ["easy", "medium", "hard"],
      experience_level: ["beginner", "intermediate", "advanced"],
      garden_role: ["viewer", "editor"],
      garden_size: ["lt50", "50_200", "200_500", "gt500"],
      garden_type: ["house", "cottage", "allotment", "balcony"],
      item_kind: [
        "bed",
        "raised_bed",
        "greenhouse",
        "cold_frame",
        "gazebo",
        "pool",
        "pond",
        "terrace",
        "shed",
        "rain_barrel",
        "fruit_tree",
        "compost",
        "sandpit",
        "path",
        "house",
        "lawn",
        "fire_pit",
        "custom",
      ],
      item_source: ["manual", "cadastre", "detected"],
      journal_type: ["sow", "harvest", "care", "observe"],
      neighbor_relation: ["good", "bad"],
      rotation_group: [
        "brassica",
        "fruiting",
        "root",
        "legume",
        "allium",
        "leafy",
        "perennial",
        "other",
      ],
      season: ["spring", "summer", "autumn", "winter"],
      task_source: ["catalog", "crop", "weather", "custom"],
      task_type: ["sow", "harvest", "care", "observe", "work", "custom"],
      theme_pref: ["system", "light", "dark"],
    },
  },
} as const
