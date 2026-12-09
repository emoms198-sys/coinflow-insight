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
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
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
          entry_type: string
          id: string
          mood: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          content?: string
          created_at?: string
          entry_type?: string
          id?: string
          mood?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean
          content?: string
          created_at?: string
          entry_type?: string
          id?: string
          mood?: string | null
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
      goals: {
        Row: {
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
      mind_map_nodes: {
        Row: {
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
      profiles: {
        Row: {
          created_at: string
          id: string
          telegram_chat_id: number | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          telegram_chat_id?: number | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          telegram_chat_id?: number | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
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
          status?: string
          updated_at?: string
        }
        Relationships: []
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_shared_debt: { Args: { _token: string }; Returns: string }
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
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
