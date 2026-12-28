import {bigserial,index,integer,jsonb,pgTable,text,timestamp,uniqueIndex} from "drizzle-orm/pg-core";
export const gameSnapshots=pgTable("ant_game_snapshot",{
 gameId:text("game_id").primaryKey(),version:integer("version").notNull(),stateJson:jsonb("state_json").notNull(),
 updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()
});
export const gameEvents=pgTable("ant_game_event",{
 id:bigserial("id",{mode:"number"}).primaryKey(),gameId:text("game_id").notNull(),gameVersion:integer("game_version").notNull(),
 commandId:text("command_id").notNull(),playerId:text("player_id").notNull(),commandType:text("command_type").notNull(),
 createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
},t=>[uniqueIndex("ant_game_event_command_id_uq").on(t.commandId),index("ant_game_event_game_version_idx").on(t.gameId,t.gameVersion)]);
