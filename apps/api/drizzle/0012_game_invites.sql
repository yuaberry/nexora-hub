CREATE TABLE IF NOT EXISTS "game_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from_user_id" uuid NOT NULL,
	"to_user_id" uuid NOT NULL,
	"game_id" text NOT NULL,
	"game_title" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"responded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "game_invites_to_user_idx" ON "game_invites" ("to_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "game_invites_from_user_idx" ON "game_invites" ("from_user_id");
