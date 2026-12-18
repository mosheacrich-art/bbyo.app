-- La app deja de tener parte pública: sin sesión no se ve nada.
-- Cualquiera puede pedir una cuenta, pero queda «pendiente» y no ve nada hasta que su board la acepta.
-- Al aceptarla, el board dice si es miembro (verificado) o no: quien no lo es ve los eventos, pero solo puede
-- apuntarse a los abiertos, y no ve fotos, avisos ni toolbox.

ALTER TABLE miembros ADD COLUMN estado text NOT NULL DEFAULT 'aprobado';
--> statement-breakpoint
ALTER TABLE miembros ADD CONSTRAINT miembros_estado CHECK (estado IN ('pendiente', 'aprobado'));
--> statement-breakpoint
ALTER TABLE miembros ADD COLUMN verificado boolean NOT NULL DEFAULT false;
--> statement-breakpoint
-- A quienes ya estaban los dio de alta un jefe: son miembros.
UPDATE miembros SET verificado = true;
--> statement-breakpoint
ALTER TABLE miembros ADD COLUMN nacimiento date;
--> statement-breakpoint
-- «¿Quién te conoce en BBYO?»: lo que escribe quien pide la cuenta, para que el board sepa quién es.
ALTER TABLE miembros ADD COLUMN referencia text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE INDEX miembros_estado_idx ON miembros (estado);
--> statement-breakpoint

-- «Con sesión» pasa a significar «con acceso»: staff, o una ficha aceptada. Una cuenta pendiente o bloqueada no ve nada.
CREATE OR REPLACE FUNCTION con_sesion() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(
    app_rol() = 'admin'
    OR EXISTS (SELECT 1 FROM miembros m WHERE m.usuario_id = app_usuario() AND m.estado = 'aprobado' AND app_rol() IS NOT NULL),
    false)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mi_tipo() RETURNS tipo_miembro
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.tipo FROM miembros m WHERE m.usuario_id = app_usuario() AND m.estado = 'aprobado' AND app_rol() IS NOT NULL
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mi_chapter() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.chapter_id FROM miembros m WHERE m.usuario_id = app_usuario() AND m.estado = 'aprobado' AND app_rol() IS NOT NULL
$$;
--> statement-breakpoint
-- Miembro de pleno derecho: staff, boards, y quien su board ha verificado como miembro.
CREATE OR REPLACE FUNCTION es_miembro() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(
    app_rol() = 'admin'
    OR EXISTS (
      SELECT 1 FROM miembros m
      WHERE m.usuario_id = app_usuario() AND m.estado = 'aprobado' AND app_rol() IS NOT NULL
        AND (m.verificado OR m.tipo IN ('board', 'regional'))
    ),
    false)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION miembros_de_chapter(c uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN NOT con_sesion() THEN 0 ELSE (
    SELECT count(*)::integer FROM miembros m JOIN usuarios u ON u.id = m.usuario_id
    WHERE m.chapter_id = c AND m.tipo IN ('miembro', 'board') AND m.estado = 'aprobado' AND m.verificado
      AND coalesce(u.bloqueado, false) = false
  ) END
$$;
--> statement-breakpoint
-- ¿Puede apuntarse quien pregunta? El evento admite gente y, si es solo para miembros, hay que serlo.
CREATE OR REPLACE FUNCTION puedo_apuntarme(e uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT evento_admite_inscripcion(e)
    AND (es_miembro() OR EXISTS (SELECT 1 FROM eventos x WHERE x.id = e AND x.abierto))
$$;
--> statement-breakpoint

-- Eventos: ya no hay nada visible sin sesión.
ALTER POLICY eventos_ver ON eventos
  USING (
    app_sistema()
    OR (estado IN ('publicado', 'cancelado') AND con_sesion())
    OR gestiona_chapter(chapter_id)
  );
--> statement-breakpoint
ALTER POLICY inscripciones_crear ON inscripciones
  WITH CHECK (con_sesion() AND usuario_id = app_usuario() AND estado = 'confirmada' AND llegada_en IS NULL AND puedo_apuntarme(evento_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION inscripciones_proteger() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF app_usuario() IS NULL OR app_sistema() OR gestiona_chapter(chapter_de_evento(OLD.evento_id)) THEN
    RETURN NEW;
  END IF;
  IF NEW.evento_id IS DISTINCT FROM OLD.evento_id
     OR NEW.usuario_id IS DISTINCT FROM OLD.usuario_id
     OR NEW.llegada_en IS DISTINCT FROM OLD.llegada_en THEN
    RAISE EXCEPTION 'No puedes cambiar eso de tu inscripción' USING ERRCODE = '42501';
  END IF;
  IF NEW.estado = 'confirmada' AND OLD.estado <> 'confirmada' AND NOT puedo_apuntarme(NEW.evento_id) THEN
    RAISE EXCEPTION 'El evento ya no admite inscripciones' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint

-- Fotos, toolbox y avisos: solo miembros.
ALTER POLICY albumes_ver ON albumes USING (es_miembro());
--> statement-breakpoint
ALTER POLICY fotos_ver ON fotos
  USING ((es_miembro() AND estado = 'publicada') OR gestiona_chapter(chapter_de_album(album_id)));
--> statement-breakpoint
ALTER POLICY recursos_ver ON recursos
  USING (
    gestiona_chapter(chapter_id)
    OR (es_miembro() AND (NOT solo_boards OR es_jefe()) AND (chapter_id IS NULL OR chapter_id = mi_chapter()))
  );
--> statement-breakpoint
ALTER POLICY avisos_ver ON avisos
  USING (gestiona_chapter(chapter_id) OR (es_miembro() AND (chapter_id IS NULL OR chapter_id = mi_chapter())));
--> statement-breakpoint

-- Enlaces, portada y ajustes dejan de ser públicos. Los chapters siguen visibles (nombre y ciudad): hacen falta para pedir la cuenta.
ALTER POLICY enlaces_ver ON enlaces USING (con_sesion());
--> statement-breakpoint
ALTER POLICY portada_ver ON portada_fotos USING (con_sesion());
--> statement-breakpoint
ALTER POLICY ajustes_ver ON ajustes USING (con_sesion());
--> statement-breakpoint

-- La solicitud de cuenta la escribe la API en nombre del sistema, y solo puede nacer pendiente y sin verificar.
ALTER POLICY miembros_crear ON miembros
  WITH CHECK (
    es_staff()
    OR (es_nacional() AND tipo <> 'regional')
    OR (mi_tipo() = 'board' AND chapter_id = mi_chapter() AND tipo IN ('miembro', 'padre', 'alumni'))
    OR (app_sistema() AND app_usuario() IS NULL AND estado = 'pendiente' AND NOT verificado AND tipo = 'miembro' AND chapter_id IS NOT NULL)
  );
