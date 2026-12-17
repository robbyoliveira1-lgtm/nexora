CREATE OR REPLACE FUNCTION public.admin_site_sales_statistics(p_days integer DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
DECLARE first_day date;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_store_admin_mfa(),false) THEN
  RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501';
 END IF;
 IF p_days IS NULL OR p_days NOT IN (7,30,90) THEN RAISE EXCEPTION 'Invalid period' USING ERRCODE='22023'; END IF;
 first_day := today - (p_days-1);
 RETURN (WITH paid AS (
   SELECT o.id, (o.paid_at AT TIME ZONE 'America/Sao_Paulo')::date AS day, upper(o.currency) AS currency, o.total_cents
   FROM public.orders o
   WHERE o.status='paid' AND o.paid_at >= (first_day::timestamp AT TIME ZONE 'America/Sao_Paulo') AND o.paid_at < ((today+1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
 ), by_currency AS (
   SELECT currency,sum(total_cents) total_cents FROM paid GROUP BY currency
 ), item_sales AS (
   SELECT oi.product_id,coalesce(max(oi.product_title),oi.product_id) AS title,sum(oi.quantity) AS quantity
   FROM paid p JOIN public.order_items oi ON oi.order_id=p.id
   GROUP BY oi.product_id ORDER BY quantity DESC,oi.product_id LIMIT 15
 ), days AS (
   SELECT day::date AS day FROM generate_series(first_day::timestamp,today::timestamp,interval '1 day') day
 ), daily AS (
   SELECT d.day,count(p.id) AS purchases FROM days d LEFT JOIN paid p ON p.day=d.day GROUP BY d.day ORDER BY d.day
 ), club_paid AS (
   SELECT count(*) AS cycles FROM nexora_club.periods p
   WHERE p.since >= (first_day::timestamp AT TIME ZONE 'America/Sao_Paulo') AND p.since < ((today+1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
 )
 SELECT jsonb_build_object(
   'today',today,'period',p_days,'purchases',(SELECT count(*) FROM paid),'purchasesToday',(SELECT count(*) FROM paid WHERE day=today),
   'units',(SELECT coalesce(sum(oi.quantity),0) FROM paid p JOIN public.order_items oi ON oi.order_id=p.id),
   'revenue',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.currency) FROM by_currency c),'[]'::jsonb),
   'revenueToday',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.currency) FROM (SELECT currency,sum(total_cents) total_cents FROM paid WHERE day=today GROUP BY currency) c),'[]'::jsonb),
   'daily',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.day) FROM daily d),'[]'::jsonb),
   'top',coalesce((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.quantity DESC,i.product_id) FROM item_sales i),'[]'::jsonb),
   'clubCycles',(SELECT cycles FROM club_paid)
 ));
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_site_sales_statistics(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_site_sales_statistics(integer) TO authenticated;
