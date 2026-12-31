import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1798675200000 implements MigrationInterface {
    name = 'Migration1798675200000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "games" ADD "shuffle_questions" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "questions" ADD "position" integer NOT NULL DEFAULT 0`);
        // Questions saved together share the same created_at, so ctid (physical
        // row order) is the best remaining hint of the order they were entered in
        await queryRunner.query(`
            UPDATE "questions" q
            SET "position" = o."position"
            FROM (
                SELECT "id", ROW_NUMBER() OVER (PARTITION BY "game_id" ORDER BY "created_at", ctid) - 1 AS "position"
                FROM "questions"
            ) o
            WHERE q."id" = o."id"
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "questions" DROP COLUMN "position"`);
        await queryRunner.query(`ALTER TABLE "games" DROP COLUMN "shuffle_questions"`);
    }

}
