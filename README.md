# Delzendeh Nexus Omega

نمونه داشبورد عملیاتی و مالک Delzendeh، با ابزارهای پایه برای گردش‌کارهای سازمانی، کنترل انسانی و سیاست/ممیزی.

## صفحات اصلی

- `index.html`: داشبورد عملیات و لجستیک نمونه.
- `sectors.html`: الگوهای محلی گردش‌کار نه حوزه.
- `owner.html`: داشبورد مالک، نمای 3D مفهومی و خواندن اختیاری شاخص‌های Supabase.
- `people.html`: درخواست و بررسی انسانی مشارکت‌کنندگان.
- `route-planner.html`: تصمیم‌یار مسیر روی گراف ساختگی.
- `revenue.html`: بسته‌های خدمت و فرم پیش‌نویس درخواست تجاری.

## Policy & Audit Backbone

- `schemas/decision-event.v1.schema.json`: قرارداد رویداد append-only.
- `policy-engine.mjs`: ارزیاب قطعی و fail-closed؛ اجازه فقط برای ثبت proposal، هرگز اجرای اقدام.
- `supabase/migrations/202612070005_policy_audit.sql`: ذخیره رویداد سازمانی با RLS، منع نوشتن مرورگر و منع UPDATE/DELETE در دیتابیس.
- `tests/policy-engine.test.mjs`: تست سناریوهای FX، پرداخت، تقلب، قرارداد و کنترل IoT.

برای تست:

```bash
node --test tests/policy-engine.test.mjs tests/route-planner.test.mjs
```

راهنما و تعارض‌های policy در `docs/POLICY-AUDIT-BACKBONE.md` شرح داده شده است.

## راه‌اندازی و مرزهای عملیاتی

migrationها را اول در Supabase محلی و staging مرور و تست کنید. کلید service-role فقط در بک‌اند/secret manager می‌ماند. داده‌های داشبورد، رتبه‌بندی عامل‌ها، پیش‌بینی مالی و مسیرهای نمونه واقعی نیستند. هیچ پرداخت، معامله FX، اقدام درمانی، قرارداد، مسدودسازی خودکار طرف معامله، سفارش یا کنترل تجهیزات اجرا نمی‌شود. محصول production یا درآمد واقعی با صرف ثبت این کد ایجاد نمی‌شود.
