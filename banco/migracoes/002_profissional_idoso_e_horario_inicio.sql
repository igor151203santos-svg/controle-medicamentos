-- =====================================================================
-- Migração 002 (passo 6)
--
-- Uma "migração" é um script que muda um banco que JÁ EXISTE, sem
-- apagar os dados. O schema.sql também já foi atualizado, para quem
-- for criar o banco do zero.
-- =====================================================================

-- AJUSTE 6: hora da primeira dose da prescrição.
ALTER TABLE prescricao
    ADD COLUMN horario_inicio TIME DEFAULT '08:00' NOT NULL;

-- AJUSTE 7: vínculo profissional <-> idoso.
CREATE TABLE profissional_idoso (
    id_profissional  INTEGER NOT NULL,
    id_idoso         INTEGER NOT NULL,
    CONSTRAINT pk_profissional_idoso PRIMARY KEY (id_profissional, id_idoso),
    CONSTRAINT fk_pi_profissional FOREIGN KEY (id_profissional)
        REFERENCES profissional_saude (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_pi_idoso FOREIGN KEY (id_idoso)
        REFERENCES idoso (id_usuario) ON DELETE CASCADE
);
