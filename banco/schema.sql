-- =====================================================================
-- Sistema de Controle de Medicamentos para Idosos (ODS 3)
-- Script de criação do banco para PostgreSQL 18
--
-- Baseado no script da modelagem (seção 4.5.3), com 9 ajustes.
-- Cada ajuste está marcado com "AJUSTE N" para você achar fácil.
--
-- Este arquivo cria o banco do zero. Num banco que já existe, as
-- mudanças posteriores são aplicadas pelos arquivos da pasta migracoes/.
-- =====================================================================


-- ---------------------------------------------------------------------
-- USUÁRIOS (igual à modelagem)
-- Uma tabela "mãe" (usuario) e uma tabela para cada tipo de usuário,
-- que reaproveita o mesmo id. É a herança do diagrama de classes.
-- ---------------------------------------------------------------------
CREATE TABLE usuario (
    id_usuario     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome           VARCHAR(120) NOT NULL,
    email          VARCHAR(150) NOT NULL,
    senha_hash     VARCHAR(255) NOT NULL,
    data_cadastro  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uq_usuario_email UNIQUE (email)
);

CREATE TABLE idoso (
    id_usuario       INTEGER PRIMARY KEY,
    data_nascimento  DATE NOT NULL,
    condicoes_saude  VARCHAR(500),
    CONSTRAINT fk_idoso_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE
);

CREATE TABLE cuidador (
    id_usuario  INTEGER PRIMARY KEY,
    parentesco  VARCHAR(50),
    telefone    VARCHAR(20),
    CONSTRAINT fk_cuidador_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE
);

CREATE TABLE profissional_saude (
    id_usuario             INTEGER PRIMARY KEY,
    registro_profissional  VARCHAR(30) NOT NULL,
    especialidade          VARCHAR(80),
    CONSTRAINT uq_profissional_registro UNIQUE (registro_profissional),
    CONSTRAINT fk_profissional_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE
);

CREATE TABLE cuidador_idoso (
    id_cuidador  INTEGER NOT NULL,
    id_idoso     INTEGER NOT NULL,
    CONSTRAINT pk_cuidador_idoso PRIMARY KEY (id_cuidador, id_idoso),
    CONSTRAINT fk_ci_cuidador FOREIGN KEY (id_cuidador)
        REFERENCES cuidador (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_ci_idoso FOREIGN KEY (id_idoso)
        REFERENCES idoso (id_usuario) ON DELETE CASCADE
);

-- AJUSTE 7: vínculo profissional <-> idoso. O idoso (ou o cuidador)
-- autoriza o profissional a ver os dados e prescrever. Sem isso, o
-- profissional não teria como acessar o idoso antes da 1ª prescrição.
CREATE TABLE profissional_idoso (
    id_profissional  INTEGER NOT NULL,
    id_idoso         INTEGER NOT NULL,
    CONSTRAINT pk_profissional_idoso PRIMARY KEY (id_profissional, id_idoso),
    CONSTRAINT fk_pi_profissional FOREIGN KEY (id_profissional)
        REFERENCES profissional_saude (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_pi_idoso FOREIGN KEY (id_idoso)
        REFERENCES idoso (id_usuario) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------
-- MEDICAMENTO
-- AJUSTE 1: cada medicamento agora pertence a um idoso (id_idoso).
-- Motivo: o estoque é a caixa de remédio que está na casa do idoso.
-- Sem isso, dois idosos que tomam Losartana dividiriam o mesmo estoque.
-- ---------------------------------------------------------------------
CREATE TABLE medicamento (
    id_medicamento   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_idoso         INTEGER      NOT NULL,                      -- AJUSTE 1
    nome             VARCHAR(120) NOT NULL,
    principio_ativo  VARCHAR(120),
    concentracao     VARCHAR(50),
    estoque_atual    INTEGER DEFAULT 0 NOT NULL,
    estoque_minimo   INTEGER DEFAULT 0 NOT NULL,
    CONSTRAINT ck_med_estoque_atual  CHECK (estoque_atual  >= 0),
    CONSTRAINT ck_med_estoque_minimo CHECK (estoque_minimo >= 0),
    CONSTRAINT fk_med_idoso FOREIGN KEY (id_idoso)               -- AJUSTE 1
        REFERENCES idoso (id_usuario) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------
-- PRESCRIÇÃO
-- AJUSTE 2: quantidade_por_dose (número). A "dosagem" continua sendo
--           texto para mostrar na tela ("1 comprimido, com água"), mas
--           o estoque precisa de um número para subtrair.
-- AJUSTE 3: id_profissional passa a ser opcional, e entra id_criado_por
--           (quem cadastrou). Assim o cuidador também pode cadastrar,
--           como mostra o protótipo da tela "Nova prescrição".
-- AJUSTE 4: tolerancia_minutos = quanto tempo o idoso tem para
--           confirmar antes de a dose virar PERDIDA. Padrão: 60 min.
-- AJUSTE 6: horario_inicio = hora da primeira dose. Com só a data de
--           início, não dá para saber se "a cada 12 h" é 08:00/20:00
--           ou 10:00/22:00.
-- ---------------------------------------------------------------------
CREATE TABLE prescricao (
    id_prescricao        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_idoso             INTEGER     NOT NULL,
    id_profissional      INTEGER,                                -- AJUSTE 3 (era NOT NULL)
    id_criado_por        INTEGER     NOT NULL,                   -- AJUSTE 3
    id_medicamento       INTEGER     NOT NULL,
    dosagem              VARCHAR(50) NOT NULL,
    quantidade_por_dose  INTEGER     DEFAULT 1  NOT NULL,        -- AJUSTE 2
    frequencia_horas     SMALLINT    NOT NULL,
    tolerancia_minutos   SMALLINT    DEFAULT 60 NOT NULL,        -- AJUSTE 4
    data_inicio          DATE        NOT NULL,
    horario_inicio       TIME        DEFAULT '08:00' NOT NULL,   -- AJUSTE 6
    data_fim             DATE,
    CONSTRAINT ck_presc_frequencia  CHECK (frequencia_horas > 0),
    CONSTRAINT ck_presc_quantidade  CHECK (quantidade_por_dose > 0),
    CONSTRAINT ck_presc_tolerancia  CHECK (tolerancia_minutos > 0),
    CONSTRAINT ck_presc_periodo     CHECK (data_fim IS NULL OR data_fim >= data_inicio),
    CONSTRAINT fk_presc_idoso FOREIGN KEY (id_idoso)
        REFERENCES idoso (id_usuario),
    CONSTRAINT fk_presc_profissional FOREIGN KEY (id_profissional)
        REFERENCES profissional_saude (id_usuario),
    CONSTRAINT fk_presc_criado_por FOREIGN KEY (id_criado_por)
        REFERENCES usuario (id_usuario),
    CONSTRAINT fk_presc_medicamento FOREIGN KEY (id_medicamento)
        REFERENCES medicamento (id_medicamento)
);


-- ---------------------------------------------------------------------
-- DOSE
-- AJUSTE 5: adiada_ate, para o botão "Lembrar em 10 minutos" do
--           protótipo. Quando o idoso adia, o lembrete volta nesse
--           horário (o prazo de tolerância continua contando do
--           horário previsto, para não adiar para sempre).
-- ---------------------------------------------------------------------
CREATE TABLE dose (
    id_dose           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_prescricao     INTEGER     NOT NULL,
    horario_previsto  TIMESTAMP   NOT NULL,
    horario_tomada    TIMESTAMP,
    adiada_ate        TIMESTAMP,                                 -- AJUSTE 5
    status            VARCHAR(10) DEFAULT 'PENDENTE' NOT NULL,
    CONSTRAINT ck_dose_status CHECK (status IN ('PENDENTE', 'TOMADA', 'PERDIDA')),
    CONSTRAINT uq_dose_horario UNIQUE (id_prescricao, horario_previsto),
    CONSTRAINT fk_dose_prescricao FOREIGN KEY (id_prescricao)
        REFERENCES prescricao (id_prescricao) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------
-- ALERTA
-- AJUSTE 8: lido = o usuário já viu o alerta.
-- AJUSTE 9: apagar a conta de quem recebe apaga os alertas dela.
-- ---------------------------------------------------------------------
CREATE TABLE alerta (
    id_alerta           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_dose             INTEGER      NOT NULL,
    id_usuario_destino  INTEGER      NOT NULL,
    tipo                VARCHAR(15)  NOT NULL,
    mensagem            VARCHAR(255) NOT NULL,
    data_envio          TIMESTAMP    DEFAULT CURRENT_TIMESTAMP NOT NULL,
    lido                BOOLEAN      DEFAULT FALSE NOT NULL,         -- AJUSTE 8
    CONSTRAINT ck_alerta_tipo CHECK (tipo IN ('LEMBRETE', 'DOSE_PERDIDA', 'ESTOQUE_BAIXO')),
    CONSTRAINT fk_alerta_dose FOREIGN KEY (id_dose)
        REFERENCES dose (id_dose) ON DELETE CASCADE,
    CONSTRAINT fk_alerta_destino FOREIGN KEY (id_usuario_destino)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE        -- AJUSTE 9
);


-- ---------------------------------------------------------------------
-- ÍNDICES (iguais à modelagem, mais um para o AJUSTE 1)
-- Índice = "sumário" que deixa as buscas mais rápidas.
-- ---------------------------------------------------------------------
CREATE INDEX ix_med_idoso        ON medicamento (id_idoso);
CREATE INDEX ix_presc_idoso      ON prescricao (id_idoso);
CREATE INDEX ix_dose_prescricao  ON dose (id_prescricao);
CREATE INDEX ix_dose_horario     ON dose (horario_previsto, status);
CREATE INDEX ix_alerta_destino   ON alerta (id_usuario_destino, data_envio);
CREATE INDEX ix_alerta_dose      ON alerta (id_dose);
