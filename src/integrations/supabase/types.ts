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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      ai_actions: {
        Row: {
          args: NonNullable<Json>
          card: Json | null
          created_at: string
          error: string | null
          id: string
          request_id: string | null
          risk: string
          status: string
          summary: string
          tool: string
          undo: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          args?: NonNullable<Json>
          card?: Json | null
          created_at?: string
          error?: string | null
          id?: string
          request_id?: string | null
          risk: string
          status: string
          summary?: string
          tool: string
          undo?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          args?: NonNullable<Json>
          card?: Json | null
          created_at?: string
          error?: string | null
          id?: string
          request_id?: string | null
          risk?: string
          status?: string
          summary?: string
          tool?: string
          undo?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_budget: {
        Row: {
          daily_usd: number
          id: boolean
          monthly_usd: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          daily_usd: number
          id?: boolean
          monthly_usd: number
          updated_at?: string
        }
        Update: {
          daily_usd?: number
          id?: boolean
          monthly_usd?: number
          updated_at?: string
        }
        Relationships: []
      }
      ai_insights: {
        Row: {
          content: string
          created_at: string
          id: string
          insight_type: string
          metadata: Json | null
          section: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          insight_type: string
          metadata?: Json | null
          section: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          insight_type?: string
          metadata?: Json | null
          section?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_memory: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_plan_limits: {
        Row: {
          max_concurrent: number
          max_model_calls: number
          max_tool_calls: number
          per_day: number
          per_minute: number
          plan: string
          updated_at: string
          voice_per_day: number
        }
        ComputedFields: never
        Insert: {
          max_concurrent: number
          max_model_calls: number
          max_tool_calls: number
          per_day: number
          per_minute: number
          plan: string
          updated_at?: string
          voice_per_day: number
        }
        Update: {
          max_concurrent?: number
          max_model_calls?: number
          max_tool_calls?: number
          per_day?: number
          per_minute?: number
          plan?: string
          updated_at?: string
          voice_per_day?: number
        }
        Relationships: []
      }
      ai_requests: {
        Row: {
          created_at: string
          request_id: string
          response: Json | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          request_id: string
          response?: Json | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          request_id?: string
          response?: Json | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_settings: {
        Row: {
          auto_execute: boolean
          created_at: string
          memory_enabled: boolean
          proactive_hints: boolean
          server_transcription: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_execute?: boolean
          created_at?: string
          memory_enabled?: boolean
          proactive_hints?: boolean
          server_transcription?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_execute?: boolean
          created_at?: string
          memory_enabled?: boolean
          proactive_hints?: boolean
          server_transcription?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          cost_usd: number
          created_at: string
          id: string
          input_tokens: number
          kind: string
          model: string
          output_tokens: number
          request_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number
          created_at?: string
          id?: string
          input_tokens?: number
          kind: string
          model: string
          output_tokens?: number
          request_id?: string | null
          user_id: string
        }
        Update: {
          cost_usd?: number
          created_at?: string
          id?: string
          input_tokens?: number
          kind?: string
          model?: string
          output_tokens?: number
          request_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_user_plans: {
        Row: {
          plan: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          plan: string
          updated_at?: string
          user_id: string
        }
        Update: {
          plan?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_user_plans_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "ai_plan_limits"
            referencedColumns: ["plan"]
          },
        ]
      }
      cart_items: {
        Row: {
          color: string
          created_at: string
          id: string
          listing_id: string
          quantity: number
          size: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          listing_id: string
          quantity?: number
          size?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          listing_id?: string
          quantity?: number
          size?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          meta: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_notifications: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          event_type: string
          id: string
          is_read: boolean
          message_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          event_type?: string
          id?: string
          is_read?: boolean
          message_id?: string | null
          title?: string
          user_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          event_type?: string
          id?: string
          is_read?: boolean
          message_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_notifications_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_notifications_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reports: {
        Row: {
          created_at: string
          details: string
          id: string
          message_id: string | null
          reason: string
          reported_user_id: string | null
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          message_id?: string | null
          reason: string
          reported_user_id?: string | null
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          message_id?: string | null
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          category: string | null
          conversation_id: string
          cover_url: string | null
          created_at: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          conversation_id: string
          cover_url?: string | null
          created_at?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          category?: string | null
          conversation_id?: string
          cover_url?: string | null
          created_at?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communities_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      community_join_requests: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          responded_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          responded_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          responded_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_join_requests_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_join_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_moderation: {
        Row: {
          action: string
          actor_id: string
          conversation_id: string
          created_at: string
          id: string
          message_id: string | null
          reason: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          conversation_id: string
          created_at?: string
          id?: string
          message_id?: string | null
          reason?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          conversation_id?: string
          created_at?: string
          id?: string
          message_id?: string | null
          reason?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_moderation_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_moderation_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_moderation_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_moderation_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_permissions: {
        Row: {
          can_delete: boolean
          can_edit_others: boolean
          can_edit_own: boolean
          can_manage_appearance: boolean
          can_manage_subscribers: boolean
          can_pin: boolean
          can_post: boolean
          conversation_id: string
          granted_by: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_delete?: boolean
          can_edit_others?: boolean
          can_edit_own?: boolean
          can_manage_appearance?: boolean
          can_manage_subscribers?: boolean
          can_pin?: boolean
          can_post?: boolean
          conversation_id: string
          granted_by: string
          updated_at?: string
          user_id: string
        }
        Update: {
          can_delete?: boolean
          can_edit_others?: boolean
          can_edit_own?: boolean
          can_manage_appearance?: boolean
          can_manage_subscribers?: boolean
          can_pin?: boolean
          can_post?: boolean
          conversation_id?: string
          granted_by?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_permissions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_drafts: {
        Row: {
          author_id: string
          content: string
          conversation_id: string
          created_at: string
          id: string
          poll_options: string[]
          poll_question: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          poll_options?: string[]
          poll_question?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          poll_options?: string[]
          poll_question?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_drafts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_drafts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_requests: {
        Row: {
          created_at: string
          id: string
          recipient_id: string
          responded_at: string | null
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recipient_id: string
          responded_at?: string | null
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          recipient_id?: string
          responded_at?: string | null
          sender_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_requests_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          contact_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_invites: {
        Row: {
          conversation_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number | null
          revoked_at: string | null
          token: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          revoked_at?: string | null
          token?: string
          use_count?: number
        }
        Update: {
          conversation_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          revoked_at?: string | null
          token?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "conversation_invites_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          id: string
          joined_at: string
          last_read_at: string | null
          muted: boolean
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          joined_at?: string
          last_read_at?: string | null
          muted?: boolean
          role?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          joined_at?: string
          last_read_at?: string | null
          muted?: boolean
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string
          description: string
          direct_key: string | null
          id: string
          info_permission: string
          invite_permission: string
          is_public: boolean
          last_message_at: string
          title: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by: string
          description?: string
          direct_key?: string | null
          id?: string
          info_permission?: string
          invite_permission?: string
          is_public?: boolean
          last_message_at?: string
          title?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string
          description?: string
          direct_key?: string | null
          id?: string
          info_permission?: string
          invite_permission?: string
          is_public?: boolean
          last_message_at?: string
          title?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_quotes: {
        Row: {
          author: string | null
          category: string | null
          created_at: string | null
          id: string
          quote: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          quote: string
        }
        Update: {
          author?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          quote?: string
        }
        Relationships: []
      }
      debt_payments: {
        Row: {
          amount: number
          comment: string | null
          confirmed_at: string | null
          created_at: string
          debt_id: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          comment?: string | null
          confirmed_at?: string | null
          created_at?: string
          debt_id: string
          id?: string
          status?: string
        }
        Update: {
          amount?: number
          comment?: string | null
          confirmed_at?: string | null
          created_at?: string
          debt_id?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "debt_payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "shared_debts"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          amount: number
          created_at: string
          daily_payment: number | null
          deadline: string | null
          id: string
          interest_rate: number | null
          name: string
          paid_amount: number
          total_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          daily_payment?: number | null
          deadline?: string | null
          id?: string
          interest_rate?: number | null
          name: string
          paid_amount?: number
          total_amount?: number
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          daily_payment?: number | null
          deadline?: string | null
          id?: string
          interest_rate?: number | null
          name?: string
          paid_amount?: number
          total_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      diary_entries: {
        Row: {
          completed: boolean
          content: string
          created_at: string
          day_summary: string
          entry_type: string
          gratitude: string
          id: string
          lessons: string
          mood: string | null
          photos: string[]
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          content?: string
          created_at?: string
          day_summary?: string
          entry_type?: string
          gratitude?: string
          id?: string
          lessons?: string
          mood?: string | null
          photos?: string[]
          title?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          content?: string
          created_at?: string
          day_summary?: string
          entry_type?: string
          gratitude?: string
          id?: string
          lessons?: string
          mood?: string | null
          photos?: string[]
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      english_daily_lessons: {
        Row: {
          completed: boolean
          completed_at: string | null
          content: string | null
          created_at: string
          day_number: number
          exercise: string | null
          grammar: string | null
          id: string
          lesson_type: string
          level: string
          title: string
          topic: string | null
          updated_at: string
          user_id: string
          words: Json | null
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          content?: string | null
          created_at?: string
          day_number: number
          exercise?: string | null
          grammar?: string | null
          id?: string
          lesson_type: string
          level: string
          title: string
          topic?: string | null
          updated_at?: string
          user_id: string
          words?: Json | null
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          content?: string | null
          created_at?: string
          day_number?: number
          exercise?: string | null
          grammar?: string | null
          id?: string
          lesson_type?: string
          level?: string
          title?: string
          topic?: string | null
          updated_at?: string
          user_id?: string
          words?: Json | null
        }
        Relationships: []
      }
      finance_payments: {
        Row: {
          amount: number
          client_id: string
          created_at: string
          debt_id: string | null
          goal_id: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_id: string
          created_at?: string
          debt_id?: string | null
          goal_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          client_id?: string
          created_at?: string
          debt_id?: string | null
          goal_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          archived_at: string | null
          category: string | null
          created_at: string
          current_amount: number
          daily_contribution: number | null
          deadline: string | null
          id: string
          is_completed: boolean
          name: string
          target_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          current_amount?: number
          daily_contribution?: number | null
          deadline?: string | null
          id?: string
          is_completed?: boolean
          name: string
          target_amount?: number
          user_id: string
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          current_amount?: number
          daily_contribution?: number | null
          deadline?: string | null
          id?: string
          is_completed?: boolean
          name?: string
          target_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      habits: {
        Row: {
          category: string | null
          category_id: string | null
          completed: boolean
          completed_dates: NonNullable<Json>
          created_at: string
          duration: number | null
          id: string
          last_notification_sent: string | null
          month_days: NonNullable<Json>
          name: string
          notification_enabled: boolean
          reminder_time_utc: string | null
          repeat_count: number
          schedule_type: string
          show_date: string | null
          telegram_notifications_enabled: boolean
          time: string | null
          user_id: string
          weekdays: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          category_id?: string | null
          completed?: boolean
          completed_dates?: NonNullable<Json>
          created_at?: string
          duration?: number | null
          id?: string
          last_notification_sent?: string | null
          month_days?: NonNullable<Json>
          name: string
          notification_enabled?: boolean
          reminder_time_utc?: string | null
          repeat_count?: number
          schedule_type?: string
          show_date?: string | null
          telegram_notifications_enabled?: boolean
          time?: string | null
          user_id: string
          weekdays?: NonNullable<Json>
        }
        Update: {
          category?: string | null
          category_id?: string | null
          completed?: boolean
          completed_dates?: NonNullable<Json>
          created_at?: string
          duration?: number | null
          id?: string
          last_notification_sent?: string | null
          month_days?: NonNullable<Json>
          name?: string
          notification_enabled?: boolean
          reminder_time_utc?: string | null
          repeat_count?: number
          schedule_type?: string
          show_date?: string | null
          telegram_notifications_enabled?: boolean
          time?: string | null
          user_id?: string
          weekdays?: NonNullable<Json>
        }
        Relationships: []
      }
      listing_favorites: {
        Row: {
          created_at: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          listing_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_favorites_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_private: {
        Row: {
          cost_price: number | null
          listing_id: string
        }
        ComputedFields: never
        Insert: {
          cost_price?: number | null
          listing_id: string
        }
        Update: {
          cost_price?: number | null
          listing_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_private_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_views: {
        Row: {
          listing_id: string
          user_id: string
          viewed_on: string
        }
        ComputedFields: never
        Insert: {
          listing_id: string
          user_id: string
          viewed_on?: string
        }
        Update: {
          listing_id?: string
          user_id?: string
          viewed_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_views_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          attributes: NonNullable<Json>
          category: string
          colors: string[]
          condition: string
          created_at: string
          delivery: string
          description: string
          discount_price: number | null
          id: string
          in_feed: boolean
          photos: string[]
          price: number
          region: string
          seller_id: string
          shop_category: string
          shop_id: string | null
          sizes: string[]
          status: string
          stock: number | null
          title: string
          updated_at: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          category: string
          colors?: string[]
          condition?: string
          created_at?: string
          delivery?: string
          description?: string
          discount_price?: number | null
          id?: string
          in_feed?: boolean
          photos?: string[]
          price: number
          region?: string
          seller_id: string
          shop_category?: string
          shop_id?: string | null
          sizes?: string[]
          status?: string
          stock?: number | null
          title: string
          updated_at?: string
          views_count?: number
        }
        Update: {
          attributes?: NonNullable<Json>
          category?: string
          colors?: string[]
          condition?: string
          created_at?: string
          delivery?: string
          description?: string
          discount_price?: number | null
          id?: string
          in_feed?: boolean
          photos?: string[]
          price?: number
          region?: string
          seller_id?: string
          shop_category?: string
          shop_id?: string | null
          sizes?: string[]
          status?: string
          stock?: number | null
          title?: string
          updated_at?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      market_reports: {
        Row: {
          created_at: string
          details: string
          id: string
          listing_id: string | null
          reason: string
          reporter_id: string
          review_id: string | null
          shop_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          listing_id?: string | null
          reason: string
          reporter_id?: string
          review_id?: string | null
          shop_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          listing_id?: string | null
          reason?: string
          reporter_id?: string
          review_id?: string | null
          shop_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_reports_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      message_attachments: {
        Row: {
          bucket_id: string
          created_at: string
          file_name: string
          file_size: number
          id: string
          message_id: string
          mime_type: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          bucket_id?: string
          created_at?: string
          file_name: string
          file_size: number
          id?: string
          message_id: string
          mime_type: string
          storage_path: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          file_name?: string
          file_size?: number
          id?: string
          message_id?: string
          mime_type?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_listings: {
        Row: {
          listing_id: string
          message_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          listing_id: string
          message_id: string
          position?: number
        }
        Update: {
          listing_id?: string
          message_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_listings_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_listings_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reads: {
        Row: {
          delivered_at: string
          message_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          delivered_at?: string
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          delivered_at?: string
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          client_id: string
          content: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          forwarded_from_message_id: string | null
          id: string
          is_pinned: boolean
          message_type: string
          order_id: string | null
          reply_to_message_id: string | null
          sender_id: string
          shared_result_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string
          content?: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          forwarded_from_message_id?: string | null
          id?: string
          is_pinned?: boolean
          message_type?: string
          order_id?: string | null
          reply_to_message_id?: string | null
          sender_id: string
          shared_result_id?: string | null
        }
        Update: {
          client_id?: string
          content?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          forwarded_from_message_id?: string | null
          id?: string
          is_pinned?: boolean
          message_type?: string
          order_id?: string | null
          reply_to_message_id?: string | null
          sender_id?: string
          shared_result_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_forwarded_from_message_id_fkey"
            columns: ["forwarded_from_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_message_id_fkey"
            columns: ["reply_to_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_shared_result_id_fkey"
            columns: ["shared_result_id"]
            isOneToOne: false
            referencedRelation: "shared_results"
            referencedColumns: ["id"]
          },
        ]
      }
      mind_map_nodes: {
        Row: {
          collapsed: boolean
          color: string
          created_at: string
          description: string
          id: string
          is_root: boolean
          note_id: string | null
          parent_id: string | null
          position_x: number
          position_y: number
          title: string
          updated_at: string
          user_id: string
          view_offset_x: number
          view_offset_y: number
          view_zoom: number
        }
        ComputedFields: never
        Insert: {
          collapsed?: boolean
          color?: string
          created_at?: string
          description?: string
          id?: string
          is_root?: boolean
          note_id?: string | null
          parent_id?: string | null
          position_x?: number
          position_y?: number
          title?: string
          updated_at?: string
          user_id: string
          view_offset_x?: number
          view_offset_y?: number
          view_zoom?: number
        }
        Update: {
          collapsed?: boolean
          color?: string
          created_at?: string
          description?: string
          id?: string
          is_root?: boolean
          note_id?: string | null
          parent_id?: string | null
          position_x?: number
          position_y?: number
          title?: string
          updated_at?: string
          user_id?: string
          view_offset_x?: number
          view_offset_y?: number
          view_zoom?: number
        }
        Relationships: [
          {
            foreignKeyName: "mind_map_nodes_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "diary_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mind_map_nodes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "mind_map_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      mindmap_templates: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          name_en: string | null
          sort_order: number
          structure: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          name_en?: string | null
          sort_order?: number
          structure: NonNullable<Json>
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          name_en?: string | null
          sort_order?: number
          structure?: NonNullable<Json>
        }
        Relationships: []
      }
      notification_logs: {
        Row: {
          created_at: string
          error_message: string | null
          habit_id: string | null
          id: string
          scheduled_time: string | null
          sent_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          habit_id?: string | null
          id?: string
          scheduled_time?: string | null
          sent_at?: string
          status: string
          user_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          habit_id?: string | null
          id?: string
          scheduled_time?: string | null
          sent_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_costs: {
        Row: {
          cost_price: number | null
          order_item_id: string
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          cost_price?: number | null
          order_item_id: string
          shop_id: string
        }
        Update: {
          cost_price?: number | null
          order_item_id?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_item_costs_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: true
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_costs_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          color: string
          id: string
          listing_id: string | null
          order_id: string
          photo: string | null
          price: number
          quantity: number
          size: string
          title: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          id?: string
          listing_id?: string | null
          order_id: string
          photo?: string | null
          price: number
          quantity: number
          size?: string
          title: string
        }
        Update: {
          color?: string
          id?: string
          listing_id?: string | null
          order_id?: string
          photo?: string | null
          price?: number
          quantity?: number
          size?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          buyer_id: string
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string
          comment: string
          completed_at: string | null
          conversation_id: string | null
          created_at: string
          id: string
          number: number
          payment_confirmed_at: string | null
          payment_received: boolean
          refunded: boolean
          shop_id: string
          status: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id: string
          comment?: string
          completed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          number?: never
          payment_confirmed_at?: string | null
          payment_received?: boolean
          refunded?: boolean
          shop_id: string
          status?: string
          total: number
          updated_at?: string
        }
        Update: {
          buyer_id?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string
          comment?: string
          completed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          number?: never
          payment_confirmed_at?: string | null
          payment_received?: boolean
          refunded?: boolean
          shop_id?: string
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      post_poll_options: {
        Row: {
          id: string
          label: string
          message_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          message_id: string
          position: number
        }
        Update: {
          id?: string
          label?: string
          message_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_poll_options_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "post_polls"
            referencedColumns: ["message_id"]
          },
        ]
      }
      post_poll_votes: {
        Row: {
          created_at: string
          message_id: string
          option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          option_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_poll_votes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "post_polls"
            referencedColumns: ["message_id"]
          },
          {
            foreignKeyName: "post_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "post_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_polls: {
        Row: {
          message_id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          question: string
        }
        Update: {
          message_id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_polls_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      post_views: {
        Row: {
          message_id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          message_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_views_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          cover_id: string | null
          created_at: string
          full_name: string | null
          id: string
          last_seen_at: string | null
          telegram_chat_id: number | null
          timezone: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          cover_id?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          last_seen_at?: string | null
          telegram_chat_id?: number | null
          timezone?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          cover_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          last_seen_at?: string | null
          telegram_chat_id?: number | null
          timezone?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      reviews: {
        Row: {
          body: string
          buyer_id: string
          created_at: string
          id: string
          order_id: string
          photos: string[]
          quality: number
          rating: number
          replied_at: string | null
          reply: string | null
          service: number
          shop_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          buyer_id: string
          created_at?: string
          id?: string
          order_id: string
          photos?: string[]
          quality: number
          rating: number
          replied_at?: string | null
          reply?: string | null
          service: number
          shop_id: string
          status?: string
        }
        Update: {
          body?: string
          buyer_id?: string
          created_at?: string
          id?: string
          order_id?: string
          photos?: string[]
          quality?: number
          rating?: number
          replied_at?: string | null
          reply?: string | null
          service?: number
          shop_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_debts: {
        Row: {
          amount: number
          closed_at: string | null
          created_at: string
          creditor_debt_id: string | null
          creditor_user_id: string
          deadline: string | null
          debtor_debt_id: string | null
          debtor_user_id: string | null
          description: string
          id: string
          invite_expires_at: string | null
          invite_token: string | null
          paid_amount: number
          pending_debtor_id: string | null
          pending_terms: Json | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          closed_at?: string | null
          created_at?: string
          creditor_debt_id?: string | null
          creditor_user_id: string
          deadline?: string | null
          debtor_debt_id?: string | null
          debtor_user_id?: string | null
          description: string
          id?: string
          invite_expires_at?: string | null
          invite_token?: string | null
          paid_amount?: number
          pending_debtor_id?: string | null
          pending_terms?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          closed_at?: string | null
          created_at?: string
          creditor_debt_id?: string | null
          creditor_user_id?: string
          deadline?: string | null
          debtor_debt_id?: string | null
          debtor_user_id?: string | null
          description?: string
          id?: string
          invite_expires_at?: string | null
          invite_token?: string | null
          paid_amount?: number
          pending_debtor_id?: string | null
          pending_terms?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_debts_pending_debtor_id_fkey"
            columns: ["pending_debtor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_results: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          owner_id: string
          result_date: string
          result_type: string
          source_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id: string
          result_date?: string
          result_type: string
          source_path?: string
          title: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id?: string
          result_date?: string
          result_type?: string
          source_path?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_results_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_expenses: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          id: string
          shop_id: string
          spent_on: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string
          id?: string
          shop_id: string
          spent_on?: string
          title: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          id?: string
          shop_id?: string
          spent_on?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_expenses_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_staff: {
        Row: {
          can_finance: boolean
          can_orders: boolean
          can_products: boolean
          can_stock: boolean
          created_at: string
          role: string
          shop_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_finance?: boolean
          can_orders?: boolean
          can_products?: boolean
          can_stock?: boolean
          created_at?: string
          role?: string
          shop_id: string
          user_id: string
        }
        Update: {
          can_finance?: boolean
          can_orders?: boolean
          can_products?: boolean
          can_stock?: boolean
          created_at?: string
          role?: string
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_staff_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          categories: string[]
          community_id: string | null
          contacts: string
          cover_path: string | null
          created_at: string
          delivery_terms: string
          description: string
          id: string
          is_blocked: boolean
          logo_path: string | null
          name: string
          owner_id: string
          payment_terms: string
          rating_avg: number
          rating_count: number
          settings: NonNullable<Json>
          theme: NonNullable<Json>
          updated_at: string
          username: string
          working_hours: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          community_id?: string | null
          contacts?: string
          cover_path?: string | null
          created_at?: string
          delivery_terms?: string
          description?: string
          id?: string
          is_blocked?: boolean
          logo_path?: string | null
          name: string
          owner_id: string
          payment_terms?: string
          rating_avg?: number
          rating_count?: number
          settings?: NonNullable<Json>
          theme?: NonNullable<Json>
          updated_at?: string
          username: string
          working_hours?: string
        }
        Update: {
          categories?: string[]
          community_id?: string | null
          contacts?: string
          cover_path?: string | null
          created_at?: string
          delivery_terms?: string
          description?: string
          id?: string
          is_blocked?: boolean
          logo_path?: string | null
          name?: string
          owner_id?: string
          payment_terms?: string
          rating_avg?: number
          rating_count?: number
          settings?: NonNullable<Json>
          theme?: NonNullable<Json>
          updated_at?: string
          username?: string
          working_hours?: string
        }
        Relationships: [
          {
            foreignKeyName: "shops_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shops_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          listing_id: string | null
          listing_title: string
          note: string
          order_id: string | null
          quantity: number
          shop_id: string
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          listing_id?: string | null
          listing_title?: string
          note?: string
          order_id?: string | null
          quantity: number
          shop_id: string
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          listing_id?: string | null
          listing_title?: string
          note?: string
          order_id?: string | null
          quantity?: number
          shop_id?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_updates: {
        Row: {
          chat_id: number | null
          created_at: string
          raw: NonNullable<Json>
          update_id: number
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          created_at?: string
          raw: NonNullable<Json>
          update_id: number
        }
        Update: {
          chat_id?: number | null
          created_at?: string
          raw?: NonNullable<Json>
          update_id?: number
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          category: string
          created_at: string
          currency: string
          description: string | null
          id: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_achievements: {
        Row: {
          achievement_id: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_id: string
          unlocked_at?: string
          user_id?: string
        }
        Update: {
          achievement_id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_privacy_settings: {
        Row: {
          activity_visibility: string
          avatar_visibility: string
          communities_visibility: string
          community_invites: string
          contact_requests: string
          cover_visibility: string
          created_at: string
          direct_messages: string
          group_invites: string
          read_receipts: boolean
          show_online: boolean
          updated_at: string
          user_id: string
          username_visibility: string
        }
        ComputedFields: never
        Insert: {
          activity_visibility?: string
          avatar_visibility?: string
          communities_visibility?: string
          community_invites?: string
          contact_requests?: string
          cover_visibility?: string
          created_at?: string
          direct_messages?: string
          group_invites?: string
          read_receipts?: boolean
          show_online?: boolean
          updated_at?: string
          user_id: string
          username_visibility?: string
        }
        Update: {
          activity_visibility?: string
          avatar_visibility?: string
          communities_visibility?: string
          community_invites?: string
          contact_requests?: string
          cover_visibility?: string
          created_at?: string
          direct_messages?: string
          group_invites?: string
          read_receipts?: boolean
          show_online?: boolean
          updated_at?: string
          user_id?: string
          username_visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string | null
          id: string
          onboarding_completed: boolean
          telegram_connected: boolean
          telegram_id: number | null
          telegram_link_code: string | null
          timezone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          onboarding_completed?: boolean
          telegram_connected?: boolean
          telegram_id?: number | null
          telegram_link_code?: string | null
          timezone?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          onboarding_completed?: boolean
          telegram_connected?: boolean
          telegram_id?: number | null
          telegram_link_code?: string | null
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      word_examples: {
        Row: {
          audio_url: string | null
          created_at: string
          id: string
          sentence: string
          tense_type: string
          translation: string
          word_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          created_at?: string
          id?: string
          sentence: string
          tense_type?: string
          translation?: string
          word_id?: string | null
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          id?: string
          sentence?: string
          tense_type?: string
          translation?: string
          word_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "word_examples_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "words"
            referencedColumns: ["id"]
          },
        ]
      }
      words: {
        Row: {
          created_at: string
          id: string
          level: number
          mastered: boolean
          transcription: string | null
          translation: string | null
          user_id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level?: number
          mastered?: boolean
          transcription?: string | null
          translation?: string | null
          user_id: string
          word: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: number
          mastered?: boolean
          transcription?: string | null
          translation?: string | null
          user_id?: string
          word?: string
        }
        Relationships: []
      }
      workgroups: {
        Row: {
          conversation_id: string
          created_at: string
          project_goal: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          project_goal?: string
          updated_at?: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          project_goal?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workgroups_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_shared_debt: { Args: { _token: string }; Returns: string }
      add_conversation_member: {
        Args: { _conversation_id: string; _target_id: string }
        Returns: undefined
      }
      adjust_stock: {
        Args: {
          _kind: string
          _listing_id: string
          _note: string
          _quantity: number
          _unit_cost: number
        }
        Returns: number
      }
      ai_claim_request: {
        Args: {
          _max_concurrent: number
          _per_day: number
          _per_minute: number
          _request_id: string
          _user_id: string
        }
        Returns: Json
      }
      ai_claim_voice: {
        Args: { _cost_usd: number; _per_day: number; _user_id: string }
        Returns: Json
      }
      ai_usage_summary: {
        Args: { _all?: boolean }
        Returns: {
          cost_usd: number
          input_tokens: number
          model_calls: number
          output_tokens: number
          period: string
          requests: number
        }[]
      }
      are_cube_contacts: {
        Args: { _first_id: string; _second_id: string }
        Returns: boolean
      }
      block_cube_user: { Args: { _blocked_id: string }; Returns: undefined }
      can_access_chat_avatar: {
        Args: { _name: string; _user_id: string }
        Returns: boolean
      }
      can_access_chat_file: {
        Args: { _name: string; _user_id: string }
        Returns: boolean
      }
      can_access_community_topic: {
        Args: { _topic: string; _user_id: string }
        Returns: boolean
      }
      can_access_typing_topic: {
        Args: { _topic: string; _user_id: string }
        Returns: boolean
      }
      can_attach_cube_result: {
        Args: { _result_id: string; _user_id: string }
        Returns: boolean
      }
      can_invite_cube_user: {
        Args: { _inviter_id: string; _kind?: string; _target_id: string }
        Returns: boolean
      }
      can_message_cube_user: {
        Args: { _recipient_id: string; _sender_id: string }
        Returns: boolean
      }
      can_read_conversation: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: boolean
      }
      can_send_cube_message: {
        Args: { _conversation_id: string; _sender_id: string }
        Returns: boolean
      }
      can_upload_chat_avatar: {
        Args: { _name: string; _user_id: string }
        Returns: boolean
      }
      can_upload_chat_file: {
        Args: { _name: string; _user_id: string }
        Returns: boolean
      }
      community_can: {
        Args: {
          _conversation_id: string
          _permission: string
          _user_id: string
        }
        Returns: boolean
      }
      community_post_stats: {
        Args: { _message_ids: string[] }
        Returns: {
          poll: Json
          post_id: string
          views: number
        }[]
      }
      community_stats: { Args: { _conversation_id: string }; Returns: Json }
      conversation_role: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: string
      }
      create_conversation_invite: {
        Args: {
          _conversation_id: string
          _expires_at?: string
          _max_uses?: number
        }
        Returns: string
      }
      create_direct_conversation: {
        Args: { _target_id: string }
        Returns: string
      }
      create_group_conversation: {
        Args: {
          _description?: string
          _is_public?: boolean
          _member_ids?: string[]
          _title: string
          _type?: string
        }
        Returns: string
      }
      create_shared_debt_for_user: {
        Args: {
          _amount: number
          _deadline: string
          _description: string
          _target_id: string
        }
        Returns: string
      }
      delete_community: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      delete_cube_message: { Args: { _message_id: string }; Returns: undefined }
      discover_cube_communities: {
        Args: { _query?: string }
        Returns: {
          avatar_url: string
          conversation_id: string
          description: string
          is_member: boolean
          is_public: boolean
          member_count: number
          request_status: string
          title: string
        }[]
      }
      edit_community_post: {
        Args: { _content: string; _message_id: string }
        Returns: undefined
      }
      get_community: { Args: { _conversation_id: string }; Returns: Json }
      get_cube_profiles: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          bio: string
          full_name: string
          id: string
          last_seen_at: string
          username: string
        }[]
      }
      get_cube_public_profile: { Args: { _user_id: string }; Returns: Json }
      get_shared_debt_by_token: {
        Args: { _token: string }
        Returns: {
          amount: number
          creditor_name: string
          deadline: string
          description: string
          has_debtor: boolean
          id: string
          invite_expires_at: string
          status: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_conversation_member: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: boolean
      }
      is_market_moderator: { Args: { _uid: string }; Returns: boolean }
      join_conversation_invite: { Args: { _token: string }; Returns: string }
      join_public_community: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      list_community_join_requests: {
        Args: { _conversation_id: string }
        Returns: {
          avatar_url: string
          created_at: string
          full_name: string
          id: string
          user_id: string
          username: string
        }[]
      }
      list_cube_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          conversation_id: string
          description: string
          is_public: boolean
          last_message_content: string
          last_message_created_at: string
          last_message_id: string
          last_message_sender_id: string
          last_message_type: string
          last_read_at: string
          other_avatar_url: string
          other_full_name: string
          other_user_id: string
          other_username: string
          role: string
          title: string
          type: string
          unread_count: number
        }[]
      }
      log_community_action: {
        Args: {
          _action: string
          _conversation_id: string
          _message?: string
          _reason?: string
          _target?: string
        }
        Returns: undefined
      }
      mark_conversation_read: {
        Args: { _conversation_id: string; _mark_read?: boolean }
        Returns: undefined
      }
      market_forbidden: { Args: { _text: string }; Returns: boolean }
      moderate_market: {
        Args: { _block: boolean; _id: string; _kind: string }
        Returns: undefined
      }
      place_order: {
        Args: { _client_id: string; _comment: string; _shop_id: string }
        Returns: string
      }
      propose_shared_debt_terms: {
        Args: {
          _amount: number
          _deadline: string
          _debt_id: string
          _description: string
        }
        Returns: string
      }
      publish_community_listings: {
        Args: {
          _client_id: string
          _content: string
          _conversation_id: string
          _listing_ids: string[]
        }
        Returns: string
      }
      publish_community_post: {
        Args: {
          _client_id?: string
          _content: string
          _conversation_id: string
          _draft_id?: string
          _poll_options?: string[]
          _poll_question?: string
        }
        Returns: string
      }
      record_finance_payment: {
        Args: {
          _amount: number
          _client_id: string
          _kind: string
          _target_id: string
        }
        Returns: number
      }
      record_listing_view: { Args: { _listing_id: string }; Returns: undefined }
      record_post_views: {
        Args: { _message_ids: string[] }
        Returns: undefined
      }
      refresh_shop_rating: { Args: { _shop_id: string }; Returns: undefined }
      remove_conversation_member: {
        Args: { _conversation_id: string; _target_id: string }
        Returns: undefined
      }
      reply_review: {
        Args: { _reply: string; _review_id: string }
        Returns: undefined
      }
      request_community_join: {
        Args: { _conversation_id: string }
        Returns: string
      }
      resolve_shared_debt_payment: {
        Args: { _accept: boolean; _payment_id: string }
        Returns: boolean
      }
      respond_community_join: {
        Args: { _accept: boolean; _request_id: string }
        Returns: undefined
      }
      respond_contact_request: {
        Args: { _accept: boolean; _request_id: string }
        Returns: undefined
      }
      respond_shared_debt_invite: {
        Args: { _accept: boolean; _debt_id: string }
        Returns: undefined
      }
      respond_shared_debt_terms: {
        Args: { _accept: boolean; _debt_id: string }
        Returns: undefined
      }
      ring_community: {
        Args: { _conversation_id: string; _message_id: string }
        Returns: undefined
      }
      search_cube_users: {
        Args: { _limit?: number; _query: string }
        Returns: {
          avatar_url: string
          bio: string
          full_name: string
          id: string
          last_seen_at: string
          username: string
        }[]
      }
      send_contact_request: { Args: { _recipient_id: string }; Returns: string }
      set_community_staff: {
        Args: {
          _conversation_id: string
          _permissions?: Json
          _role: string
          _target_id: string
        }
        Returns: undefined
      }
      set_conversation_member_role: {
        Args: { _conversation_id: string; _role: string; _target_id: string }
        Returns: undefined
      }
      set_conversation_muted: {
        Args: { _conversation_id: string; _muted: boolean }
        Returns: undefined
      }
      set_order_payment: {
        Args: { _order_id: string; _received: boolean }
        Returns: undefined
      }
      shop_analytics: {
        Args: { _days: number; _shop_id: string }
        Returns: Json
      }
      shop_can: {
        Args: { _permission: string; _shop_id: string; _uid: string }
        Returns: boolean
      }
      submit_review: {
        Args: {
          _body: string
          _order_id: string
          _photos: string[]
          _quality: number
          _rating: number
          _service: number
        }
        Returns: string
      }
      toggle_cube_message_pin: {
        Args: { _message_id: string; _pinned: boolean }
        Returns: undefined
      }
      transfer_conversation_ownership: {
        Args: { _conversation_id: string; _target_id: string }
        Returns: undefined
      }
      update_order_status: {
        Args: { _order_id: string; _status: string }
        Returns: undefined
      }
      vote_community_poll: { Args: { _option_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
