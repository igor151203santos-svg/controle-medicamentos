-- =====================================================================
-- Migração 003 (passo 7): alertas
-- =====================================================================

-- AJUSTE 8: "lido" = o usuário já viu o alerta? Sem isso, o painel do
-- cuidador mostraria para sempre os mesmos avisos como novidade.
ALTER TABLE alerta
    ADD COLUMN lido BOOLEAN DEFAULT FALSE NOT NULL;

-- AJUSTE 9: se a conta de quem recebe o alerta for apagada, os alertas
-- dela vão junto (antes, o banco impedia apagar a conta).
ALTER TABLE alerta DROP CONSTRAINT fk_alerta_destino;
ALTER TABLE alerta
    ADD CONSTRAINT fk_alerta_destino FOREIGN KEY (id_usuario_destino)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE;

-- Índice para achar rápido os alertas de uma dose (usado pelos lembretes).
CREATE INDEX ix_alerta_dose ON alerta (id_dose);
