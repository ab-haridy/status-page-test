# مهام المشروع: موقع مخبز السنبلة

تاريخ: 2026-01-10 · الخطة: [plan.md](./plan.md)

## 1. الصفحات العامة

- [x] 1.1 رأس الموقع وتذييله
  - who: agent · owns: app/layout.tsx, app/components/SiteHeader.tsx, app/components/SiteFooter.tsx, app/components/site.module.css · depends_on: — · estimate: 2h · actual: 0.75h · issue: —
  - about: كل صفحة تحتاج رأسًا فيه اسم المخبز وروابط الصفحات الثلاث، وتذييلًا فيه العنوان وساعات العمل.
  - done: الرأس والتذييل يظهران في كل الصفحات. التنقل يعمل بلوحة المفاتيح. العنوان وساعات العمل في التذييل. البوابة تمر.
- [x] 1.2 ملف بيانات المنتجات
  - who: agent · owns: app/data/products.ts · depends_on: — · estimate: 1h · actual: 0.25h · issue: —
  - about: ملف واحد فيه كل المنتجات بأسمائها وأسعارها وصورها، تقرأ منه كل الصفحات، فيُعدَّل السعر في مكان واحد.
  - done: الملف فيه ستة منتجات مؤقتة بالحقول: الاسم، والسعر، والصورة، والوصف، وعلامة «الأكثر طلبًا». فحص الأنواع يمر.
- [ ] 1.3 قائمة المنتجات
  - who: agent · owns: app/products/ · depends_on: 1.1, 1.2 · estimate: 3h · actual: — · issue: —
  - about: صفحة تعرض كل المنتجات بصورها وأسعارها، ليختار الزائر ما يطلبه. البطاقة: cards/products.md.
  - done: شروط القبول الأربعة في cards/products.md متحققة. البوابة تمر.
- [ ] 1.4 الصفحة الرئيسية
  - who: agent · owns: app/page.tsx, app/page.module.css · depends_on: 1.1, 1.2 · estimate: 3h · actual: — · issue: —
  - about: الصفحة الأولى التي يراها الزائر: ما المخبز، وأين هو، وزر يفتح صفحة الطلب. البطاقة: cards/home.md.
  - done: شروط القبول الخمسة في cards/home.md متحققة. البوابة تمر.

## 2. طلب الاستلام

- [ ] 2.1 نموذج طلب الاستلام
  - who: agent · owns: app/order/ · depends_on: 1.1, 1.2 · estimate: 5h · actual: — · issue: —
  - about: نموذج يرسل به الزائر طلبًا يستلمه من المخبز، فيصل إلى واتساب المخبز برسالة جاهزة. البطاقة: cards/order-form.md.
  - done: شروط القبول الخمسة في cards/order-form.md متحققة، والاختبارات الآلية فيها تمر في البوابة.

## 3. المحتوى

- [ ] 3.1 صور المنتجات الحقيقية
  - who: human · owns: public/products/, app/data/products.ts · depends_on: 1.2 · estimate: 1h · actual: — · issue: —
  - about: صاحب المخبز يرسل صورة لكل منتج، والمطور يضعها مكان الصور المؤقتة.
  - done: لكل منتج صورة حقيقية بعرض 800px على الأقل. لا صورة مؤقتة في الموقع.
