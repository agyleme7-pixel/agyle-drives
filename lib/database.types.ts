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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      customers: {
        Row: {
          address: string | null
          area: string | null
          city: string | null
          company_name: string | null
          created_at: string
          customer_name: string
          email: string | null
          id: string
          latitude: number | null
          longitude: number | null
          notes: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          area?: string | null
          city?: string | null
          company_name?: string | null
          created_at?: string
          customer_name: string
          email?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          area?: string | null
          city?: string | null
          company_name?: string | null
          created_at?: string
          customer_name?: string
          email?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      deliveries: {
        Row: {
          area: string | null
          assigned_driver_id: string | null
          city: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          invoice_number: string | null
          latitude: number | null
          longitude: number | null
          google_maps_url: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address: string
          delivery_notes: string | null
          delivery_number: string
          id: string
          internal_notes: string | null
          offline_client_id: string | null
          priority: string
          proof_of_delivery_path: string | null
          reference_number: string | null
          scheduled_date: string | null
          scheduled_from: string | null
          scheduled_to: string | null
          status: string
          updated_at: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          assigned_driver_id?: string | null
          city?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string | null
          invoice_number?: string | null
          latitude?: number | null
          longitude?: number | null
          google_maps_url?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          delivery_address: string
          delivery_notes?: string | null
          delivery_number: string
          id?: string
          internal_notes?: string | null
          offline_client_id?: string | null
          priority?: string
          proof_of_delivery_path?: string | null
          reference_number?: string | null
          scheduled_date?: string | null
          scheduled_from?: string | null
          scheduled_to?: string | null
          status?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          google_maps_url?: string | null
          area?: string | null
          assigned_driver_id?: string | null
          city?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          delivery_address?: string
          delivery_notes?: string | null
          delivery_number?: string
          id?: string
          internal_notes?: string | null
          offline_client_id?: string | null
          priority?: string
          proof_of_delivery_path?: string | null
          reference_number?: string | null
          scheduled_date?: string | null
          scheduled_from?: string | null
          scheduled_to?: string | null
          status?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_assigned_driver_id_fkey"
            columns: ["assigned_driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_events: {
        Row: {
          actor_user_id: string | null
          client_event_id: string | null
          created_at: string
          delivery_id: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          new_status: string | null
          notes: string | null
          occurred_at: string
          old_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          client_event_id?: string | null
          created_at?: string
          delivery_id: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          notes?: string | null
          occurred_at?: string
          old_status?: string | null
        }
        Update: {
          actor_user_id?: string | null
          client_event_id?: string | null
          created_at?: string
          delivery_id?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          notes?: string | null
          occurred_at?: string
          old_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_locations: {
        Row: {
          accuracy_m: number | null
          delivery_id: string | null
          driver_id: string
          id: number
          latitude: number
          longitude: number
          received_at: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          delivery_id?: string | null
          driver_id: string
          id?: never
          latitude: number
          longitude: number
          received_at?: string
          recorded_at?: string
        }
        Update: {
          accuracy_m?: number | null
          delivery_id?: string | null
          driver_id?: string
          id?: never
          latitude?: number
          longitude?: number
          received_at?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_locations_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_locations_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          created_at: string
          employee_code: string | null
          full_name: string
          id: string
          is_active: boolean
          is_on_duty: boolean
          license_expiry: string | null
          license_number: string | null
          phone: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_code?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          is_on_duty?: boolean
          license_expiry?: string | null
          license_number?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          employee_code?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          is_on_duty?: boolean
          license_expiry?: string | null
          license_number?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          color: string | null
          created_at: string
          id: string
          insurance_expiry: string | null
          is_active: boolean
          make: string | null
          model: string | null
          notes: string | null
          registration_expiry: string | null
          registration_number: string
          updated_at: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          insurance_expiry?: string | null
          is_active?: boolean
          make?: string | null
          model?: string | null
          notes?: string | null
          registration_expiry?: string | null
          registration_number: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          insurance_expiry?: string | null
          is_active?: boolean
          make?: string | null
          model?: string | null
          notes?: string | null
          registration_expiry?: string | null
          registration_number?: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      driver_set_on_duty: { Args: { p_on_duty: boolean }; Returns: boolean }
      driver_update_delivery_status: {
        Args: { p_delivery_id: string; p_next_status: string; p_notes?: string | null }
        Returns: boolean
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
