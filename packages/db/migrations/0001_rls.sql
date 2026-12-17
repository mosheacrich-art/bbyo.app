-- Seguridad a nivel de fila.
-- La API solo fija app.user_id por transacción; quién es cada uno se lee de las tablas, no se fía de la API.
-- Sin usuario (parte pública de la app) solo se ve lo público: chapters, portada, enlaces y eventos abiertos publicados.
-- Las funciones SECURITY DEFINER pertenecen al dueño de las tablas y no sufren RLS, así se evita recursión.

CREATE OR REPLACE FUNCTION app_usuario() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_sistema() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.sistema', true), '') = 'on'
$$;
--> statement-breakpoint
-- Rol de la cuenta (miembro | admin). Null si no hay usuario o está bloqueado: entonces solo ve lo público.
CREATE OR REPLACE FUNCTION app_rol() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.rol FROM usuarios u
  WHERE u.id = app_usuario()
    AND coalesce(u.bloqueado, false) = false
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION con_sesion() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT app_rol() IS NOT NULL $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION es_staff() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT coalesce(app_rol() = 'admin', false) $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mi_tipo() RETURNS tipo_miembro
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.tipo FROM miembros m WHERE m.usuario_id = app_usuario() AND app_rol() IS NOT NULL
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mi_chapter() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.chapter_id FROM miembros m WHERE m.usuario_id = app_usuario() AND app_rol() IS NOT NULL
$$;
--> statement-breakpoint
-- Staff o board de España: mandan sobre todos los chapters y sobre lo que es de toda España.
CREATE OR REPLACE FUNCTION es_nacional() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT es_staff() OR coalesce(mi_tipo() = 'regional', false) $$;
--> statement-breakpoint
-- «Jefes»: staff, board de España y boards de chapter.
CREATE OR REPLACE FUNCTION es_jefe() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT es_nacional() OR coalesce(mi_tipo() = 'board', false) $$;
--> statement-breakpoint
-- ¿Puede gestionar lo de este chapter? Con c null (algo de toda España), solo staff y board de España.
CREATE OR REPLACE FUNCTION gestiona_chapter(c uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT es_nacional() OR coalesce(mi_tipo() = 'board' AND c IS NOT NULL AND c = mi_chapter(), false)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chapter_de_evento(e uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT chapter_id FROM eventos WHERE id = e
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chapter_de_album(a uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT chapter_id FROM albumes WHERE id = a
$$;
--> statement-breakpoint
-- Cuántos van a un evento (los miembros no ven las inscripciones de los demás, solo el número).
CREATE OR REPLACE FUNCTION inscritos_de_evento(e uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::integer FROM inscripciones WHERE evento_id = e AND estado = 'confirmada'
$$;
--> statement-breakpoint
-- Cuántas personas tiene un chapter (un miembro ve el número, no la lista).
CREATE OR REPLACE FUNCTION miembros_de_chapter(c uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN app_rol() IS NULL THEN 0 ELSE (
    SELECT count(*)::integer FROM miembros m JOIN usuarios u ON u.id = m.usuario_id
    WHERE m.chapter_id = c AND m.tipo IN ('miembro', 'board') AND coalesce(u.bloqueado, false) = false
  ) END
$$;
--> statement-breakpoint
-- ¿Se puede apuntar alguien ahora? Publicado, sin empezar y con sitio.
CREATE OR REPLACE FUNCTION evento_admite_inscripcion(e uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM eventos x
    WHERE x.id = e AND x.estado = 'publicado' AND x.inicio > now()
      AND (x.plazas IS NULL OR inscritos_de_evento(e) < x.plazas)
  )
$$;
--> statement-breakpoint

-- Un evento local es de un chapter; uno de España o internacional, de ninguno.
ALTER TABLE eventos ADD CONSTRAINT eventos_capa_chapter CHECK ((capa = 'local') = (chapter_id IS NOT NULL));
--> statement-breakpoint
ALTER TABLE eventos ADD CONSTRAINT eventos_precio CHECK (precio_centimos >= 0);
--> statement-breakpoint
ALTER TABLE eventos ADD CONSTRAINT eventos_plazas CHECK (plazas IS NULL OR plazas > 0);
--> statement-breakpoint
ALTER TABLE recursos ADD CONSTRAINT recursos_archivo_o_enlace CHECK ((clave IS NOT NULL) <> (url IS NOT NULL));
--> statement-breakpoint

ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE miembros ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE eventos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE inscripciones ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE albumes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE fotos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE recursos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE enlaces ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE avisos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE avisos_leidos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE portada_fotos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE ajustes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE auditoria ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Chapters: públicos (nombre y ciudad). Solo el staff los crea o cambia.
CREATE POLICY chapters_ver ON chapters FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY chapters_cambiar ON chapters FOR ALL USING (es_staff()) WITH CHECK (es_staff());
--> statement-breakpoint

-- Miembros: cada uno ve su fila y el board de su chapter; los jefes, los de su ámbito.
CREATE POLICY miembros_ver ON miembros FOR SELECT
  USING (
    app_sistema()
    OR usuario_id = app_usuario()
    OR gestiona_chapter(chapter_id)
    OR (con_sesion() AND tipo = 'board' AND chapter_id = mi_chapter())
  );
--> statement-breakpoint
-- Quién puede dar de alta o cambiar a quién: el staff a cualquiera; el board de España a todos menos a otro
-- board de España; el board de un chapter solo a miembros, padres y alumni de su chapter (nunca a sí mismo ni a otro board).
CREATE POLICY miembros_crear ON miembros FOR INSERT
  WITH CHECK (
    es_staff()
    OR (es_nacional() AND tipo <> 'regional')
    OR (mi_tipo() = 'board' AND chapter_id = mi_chapter() AND tipo IN ('miembro', 'padre', 'alumni'))
  );
--> statement-breakpoint
CREATE POLICY miembros_editar ON miembros FOR UPDATE
  USING (
    es_staff()
    OR (es_nacional() AND tipo <> 'regional')
    OR (mi_tipo() = 'board' AND chapter_id = mi_chapter() AND tipo IN ('miembro', 'padre', 'alumni'))
  )
  WITH CHECK (
    es_staff()
    OR (es_nacional() AND tipo <> 'regional')
    OR (mi_tipo() = 'board' AND chapter_id = mi_chapter() AND tipo IN ('miembro', 'padre', 'alumni'))
  );
--> statement-breakpoint
CREATE POLICY miembros_borrar ON miembros FOR DELETE
  USING (
    es_staff()
    OR (es_nacional() AND tipo <> 'regional')
    OR (mi_tipo() = 'board' AND chapter_id = mi_chapter() AND tipo IN ('miembro', 'padre', 'alumni'))
  );
--> statement-breakpoint

-- Eventos: publicados para quien tiene sesión; los abiertos, también en la parte pública; los borradores, solo quien los gestiona.
CREATE POLICY eventos_ver ON eventos FOR SELECT
  USING (
    app_sistema()
    OR (estado = 'publicado' AND (abierto OR con_sesion()))
    OR (estado = 'cancelado' AND con_sesion())
    OR gestiona_chapter(chapter_id)
  );
--> statement-breakpoint
CREATE POLICY eventos_crear ON eventos FOR INSERT WITH CHECK (gestiona_chapter(chapter_id));
--> statement-breakpoint
CREATE POLICY eventos_editar ON eventos FOR UPDATE
  USING (gestiona_chapter(chapter_id)) WITH CHECK (gestiona_chapter(chapter_id));
--> statement-breakpoint
CREATE POLICY eventos_borrar ON eventos FOR DELETE USING (gestiona_chapter(chapter_id));
--> statement-breakpoint

-- Inscripciones: cada uno las suyas; los jefes, las de los eventos que gestionan.
CREATE POLICY inscripciones_ver ON inscripciones FOR SELECT
  USING (app_sistema() OR usuario_id = app_usuario() OR gestiona_chapter(chapter_de_evento(evento_id)));
--> statement-breakpoint
CREATE POLICY inscripciones_crear ON inscripciones FOR INSERT
  WITH CHECK (con_sesion() AND usuario_id = app_usuario() AND estado = 'confirmada' AND llegada_en IS NULL AND evento_admite_inscripcion(evento_id));
--> statement-breakpoint
CREATE POLICY inscripciones_editar ON inscripciones FOR UPDATE
  USING ((con_sesion() AND usuario_id = app_usuario()) OR gestiona_chapter(chapter_de_evento(evento_id)))
  WITH CHECK ((con_sesion() AND usuario_id = app_usuario()) OR gestiona_chapter(chapter_de_evento(evento_id)));
--> statement-breakpoint
CREATE POLICY inscripciones_borrar ON inscripciones FOR DELETE
  USING (gestiona_chapter(chapter_de_evento(evento_id)));
--> statement-breakpoint

-- Un miembro solo puede cancelar o recuperar su inscripción: ni cambiarla de evento o persona, ni marcarse la llegada,
-- ni volver a apuntarse si el evento ya no admite a nadie.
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
  IF NEW.estado = 'confirmada' AND OLD.estado <> 'confirmada' AND NOT evento_admite_inscripcion(NEW.evento_id) THEN
    RAISE EXCEPTION 'El evento ya no admite inscripciones' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER inscripciones_proteger BEFORE UPDATE ON inscripciones
  FOR EACH ROW EXECUTE FUNCTION inscripciones_proteger();
--> statement-breakpoint

-- Álbumes y fotos: solo con sesión (son fotos de menores). Las pendientes o rechazadas, solo quien las gestiona.
CREATE POLICY albumes_ver ON albumes FOR SELECT USING (con_sesion());
--> statement-breakpoint
CREATE POLICY albumes_cambiar ON albumes FOR ALL
  USING (gestiona_chapter(chapter_id)) WITH CHECK (gestiona_chapter(chapter_id));
--> statement-breakpoint
CREATE POLICY fotos_ver ON fotos FOR SELECT
  USING ((con_sesion() AND estado = 'publicada') OR gestiona_chapter(chapter_de_album(album_id)));
--> statement-breakpoint
CREATE POLICY fotos_cambiar ON fotos FOR ALL
  USING (gestiona_chapter(chapter_de_album(album_id))) WITH CHECK (gestiona_chapter(chapter_de_album(album_id)));
--> statement-breakpoint

-- Toolbox: lo de España lo ve todo el que tiene sesión; lo de un chapter, ese chapter. Lo marcado «solo boards», solo los jefes.
CREATE POLICY recursos_ver ON recursos FOR SELECT
  USING (
    gestiona_chapter(chapter_id)
    OR (con_sesion() AND (NOT solo_boards OR es_jefe()) AND (chapter_id IS NULL OR chapter_id = mi_chapter()))
  );
--> statement-breakpoint
CREATE POLICY recursos_cambiar ON recursos FOR ALL
  USING (gestiona_chapter(chapter_id)) WITH CHECK (gestiona_chapter(chapter_id));
--> statement-breakpoint

-- Enlaces, portada y ajustes: públicos; los cambian el staff y el board de España.
CREATE POLICY enlaces_ver ON enlaces FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY enlaces_cambiar ON enlaces FOR ALL USING (es_nacional()) WITH CHECK (es_nacional());
--> statement-breakpoint
CREATE POLICY portada_ver ON portada_fotos FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY portada_cambiar ON portada_fotos FOR ALL USING (es_nacional()) WITH CHECK (es_nacional());
--> statement-breakpoint
CREATE POLICY ajustes_ver ON ajustes FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY ajustes_cambiar ON ajustes FOR ALL USING (es_nacional()) WITH CHECK (es_nacional());
--> statement-breakpoint

-- Avisos: los de España, a todos; los de un chapter, a ese chapter.
CREATE POLICY avisos_ver ON avisos FOR SELECT
  USING (gestiona_chapter(chapter_id) OR (con_sesion() AND (chapter_id IS NULL OR chapter_id = mi_chapter())));
--> statement-breakpoint
CREATE POLICY avisos_cambiar ON avisos FOR ALL
  USING (gestiona_chapter(chapter_id)) WITH CHECK (gestiona_chapter(chapter_id));
--> statement-breakpoint
CREATE POLICY avisos_leidos_propios ON avisos_leidos FOR ALL
  USING (con_sesion() AND usuario_id = app_usuario()) WITH CHECK (con_sesion() AND usuario_id = app_usuario());
--> statement-breakpoint

-- Auditoría: cualquiera con sesión deja su rastro; solo el staff lo lee. Nadie lo cambia ni lo borra.
CREATE POLICY auditoria_crear ON auditoria FOR INSERT
  WITH CHECK (app_sistema() OR (con_sesion() AND usuario_id = app_usuario()));
--> statement-breakpoint
CREATE POLICY auditoria_ver ON auditoria FOR SELECT USING (es_staff());
