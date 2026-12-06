# Aangan Placement Map — 2026-12-05 (Step 1, analysis only)

**Repo:** `~/workspace/terracotta-pots/aangan-store/` HEAD `28f10b5` (local, no deploy)
**Lens:** E-Commerce Listing Expert (`~/workspace/custom-skills/aangan_ecommerce_listing/SKILL.md`, founder order 2026-12-05)
**Method:** HTML/CSS/JS read + live-rendered screenshots (393px phone + 1280 desktop, Playwright). The catalog API is down locally and live (Neon pending), so screenshots were rendered with the API mocked from `db/seed/catalogue.json` + `price_config.json` — same 88 products, same image files, same page code. Screenshot evidence: `/tmp/aangan-placement-shots/` (ephemeral). Every "now" claim below was seen on screen or in code, not assumed.
**V2 references:** `~/workspace/terracotta-pots/tile-composites-v2-2026-12-05/` (balcony p049-fixed, desk p051, living p001 portrait, gifting p041) — all four viewed own-eyes for this map.

## Image-type legend (listing expert categories)

| Type | Meaning | Marketplace rule |
|---|---|---|
| **Main / clean** | Saaf background, product bada, koi text nahi | Amazon/Flipkart main image: white/clean bg, no watermark/text, product ~85% of frame |
| **Lifestyle / scene** | Customer apne ghar ki kalpana kare | Never the main image; comes after hero in photo order |
| **Scale-reference** | Roz ki cheez ke saath size samjhe | Prop must be at true scale vs labelled H/D |
| **Detail close-up** | Design / finish / texture | Real photo crop only |
| **Infographic** | Sirf sach — size diagram, included/not-included | No fake claim, no invented number |
| **No image** | Text/mascot only | — |

**Photo order standard (every product):** hero (main/clean, empty pot) → lifestyle → scale → detail → pack/set. Mobile thumbnail me pot pehchanna chahiye — dark pot on busy scene fails this, clean main passes.

## Standing guardrails (apply to every row)

- Sirf asli 88 pots ke real photos/cutouts; AI/stock/lookalike pot kabhi nahi — background me generic pot bhi nahi.
- Size sirf PDF/catalogue se. **24 of 88 pots have labelled H/D** (`size_height_cm` + `size_dia_cm`); 64 have only unlabelled `SIZE-a×b` (direction unknown — scene scale ke liye use nahi honge).
- Plant sirf styling; pot-only disclosure har jagah jahan pot dikhe. Gift-packaging vaada kabhi nahi. Saucer/stand/tray pot ke neeche kabhi nahi.
- Har nayi image founder ko jaane se pehle: PDF size match + independent checker + own-eyes.

## Summary table

| # | Placement | Abhi kya hai (file · type) | Best type | Priority |
|---|---|---|---|---|
| 1 | Hero (home top) | Saathi mascot only (`img/mascot/idle.webp` + wave video) · no product image | **No product image** (keep) | Nahi chahiye |
| 2 | Space tile — Balcony | `g-3043-1.webp` Sona Boond cropped · main/clean (misused) | **Lifestyle/scene** (V2 p049-fixed) | **Is round me zaroor** |
| 3 | Space tile — Desk | `g-3079-1.webp` Quiet Night cropped · main/clean (misused) | **Lifestyle/scene** (V2 p051) | **Is round me zaroor** |
| 4 | Space tile — Living Room | `g-3030-1.webp` Charcoal Hearth cropped · main/clean (misused) | **Lifestyle/scene** (V2 p001, regenerate landscape) | **Is round me zaroor** |
| 5 | Space tile — Gifting | `g-3075-1.webp` Little Hearts cropped · main/clean (misused) | **Lifestyle/scene** (V2 p041) | **Is round me zaroor** |
| 6 | Featured Pots cards (home) | `images[0]` Front view · main/clean | **Main/clean** (keep type, fix frame-fill) | Baad me |
| 7 | Shop by kind (8 categories) | First product per category, `object-fit:cover` 16/9 · main/clean | **Main/clean** (keep, fix crop) | Baad me |
| 8 | Shop by space (8-row list) | Text only · no image | **No image** (keep) | Nahi chahiye |
| 9 | Saver sets strip | First 3/4/5 set-eligible thumbs · main/clean | **Main/clean** (keep type, fix repetition) | Baad me |
| 10 | Build your shelf | Pool + slots, `images[0]` · main/clean on CSS shelf | **Main/clean** (keep) | Nahi chahiye |
| 11 | Story — "From clay to your home" | `g-3031-1.webp` Mitti Matka on white · main/clean | **Detail close-up** now; craft scene later | **Is round me zaroor** |
| 12 | In real homes strip | Real "In a home" photos, first 8 in catalogue order · lifestyle | **Lifestyle** (keep, curate) | Baad me |
| 13 | Product gallery | 2–8 photos/product, Swiper + thumbs · mixed | **Ordered set:** main → lifestyle → scale → detail → family | Baad me |
| 14 | Shop grid cards | `images[0]` · main/clean | **Main/clean** (keep) | Nahi chahiye |
| 15 | Cart thumbs | `images[0]` 72×72 · main/clean | **Main/clean** (keep) | Nahi chahiye |
| 16 | Footer | Saathi mascot in kiln arch · no product image | **No product image** (keep) | Nahi chahiye |
| 17 | Pot Finder quiz tiles (extra, found in audit) | First product per space · main/clean (misused, 1 duplicate) | **Lifestyle/scene** (reuse tile composites) | **Is round me zaroor** |
| 18 | OG / social share image | Saathi brand graphic · brand art | **Brand art** (keep) | Baad me |
| 19 | About page photo | `g-3090a-1.webp` Ember Handi · main/clean | **Detail/lifestyle** (reuse story image) | Baad me |
| 20 | Empty states, reviews, newsletter, soak | Saathi mascot · no product image | **No product image** (keep) | Nahi chahiye |

---

## Row-by-row detail

### 1. Hero — "Where will your pot live?"
- **Abhi:** No pot at all. Headline + big Saathi (`idle.webp`, wave video once). Cream background, leaf SVG.
- **Best:** No product image — **keep exactly this.**
- **Kyun (psychology):** Customer pehle 3 second me "ye mere liye hai kya" decide karta hai. Hero ka kaam brand + sawaal hai ("Where will your pot live?"), product bechna nahi — product agle hi section (tiles) me hai. Ek pot hero me rakhne se woh ek design poori shop ka chehra ban jata hai, baaki 87 designs chhote lagte hain.
- **Listing-expert wajah / returns risk:** Hero listing nahi hai; yahan pot photo = size/plant impression ka risk bina kisi fayde ke. Founder-approved built design bhi yahi hai (headline + Saathi only). **Scene nahi chahiye.**

### 2–5. Space tiles — Balcony / Desk / Living Room / Gifting
- **Abhi (own-eyes screenshot):** Split tile — left ivory label panel, right photo. Photo = that space's preferred product's Front view (`sona-boond g-3043-1`, `quiet-night g-3079-1`, `charcoal-hearth g-3030-1`, `little-hearts g-3075-1`), `object-fit:cover` cropped — pot edges kat rahe hain, pot chhota aur context-free hai. Tile "Balcony" kehta hai lekin photo me balcony hai hi nahi.
- **Best:** **Lifestyle/scene composite** — yehi is round ka core kaam hai.
- **Kyun:** Customer yahan design nahi, **apna corner** khareedta hai. "Balcony" tile par click karne ka faisla tab hota hai jab use apni balcony dikhe — railing, subah ki chai, dhoop. Clean product photo yahan fail hai kyunki woh "kaunsa pot" batati hai, "kahan rakhoonga" nahi. Tiles navigation hain, listing nahi — isliye scene hi sahi type hai, main/clean nahi.
- **Scene brief (V2 references, all labelled H/D, PDF-matched — verified in `AANGAN_All_Products_Master_Listing.pdf`):**
  - **Balcony → p049 Morning Bird, H11×D12** (`tile-v2-balcony-p049-fixed.webp` ready). Scene me: ledge, railing shadows, steel chai cup (scale: cup ≈ aadha pot — sahi), plastic chair edge, geeli/dhool wali ledge. Background me sirf ped/buildings — **koi pot/planter nahi** (v1 ki galti fix ho chuki hai, original file kabhi use nahi hogi).
  - **Desk → p051 Night Mandala, H9.5×D11.5** (`tile-v2-desk-p051.webp` ready). Scene me: open notebook + pen, chai mug (pot se thoda chhota — sahi scale), laptop corner blurred, cable, lamp light. Notebook pages blank — koi readable text nahi.
  - **Living Room → p001 Gold Leaf Night, H10×D11** (`tile-v2-living-p001.webp` — **portrait 856×900, kamzor; landscape regenerate zaroor**). Scene me: side table, book, kulhad chai (scale sahi), sofa + askew cushion + throw. **Dhyaan:** pot ke upar white pebbles hain — customer pebbles expect kar sakta hai; tile ke neeche pot-only line pehle se hai, phir bhi checker ko pebbles par khaas nazar rakhni hai. Kulhad terracotta rang ka hai lekin woh chai ka kulhad hai, product pot nahi — frame me saaf dikhna chahiye ki woh cup hai.
  - **Gifting → p041 Celebration Red, H11×D13** (`tile-v2-gifting-p041.webp` ready). Scene me: console table, jalta brass diya, book, warm light. **Gift box/wrapping/ribbon/card bilkul nahi** — gifting ka matlab "kisi ko dene layak corner", packaging ka vaada nahi. Fern bada hai — plant-not-included disclosure tile ke paas pehle se hai.
- **Listing-expert wajah / returns risk:** Scene tiles par sabse bada risk **size impression** hai — isliye sirf labelled H/D pots (chaaron V2 pots labelled hain) aur props true scale par. Doosra risk: warm evening light me rang badla hua lagna — isliye tile scene kabhi product page ki pehli photo nahi banegi; wahan main/clean hi rahegi (row 13). Teesra: tile photo abhi `object-fit:cover` se crop hoti hai — scene lagane par crop pot ko kaat sakta hai; build round me tile aspect ke hisaab se safe crop check zaroor.
- **Priority: Is round me zaroor** (4 me se 3 ready hain; living regenerate).

### 6. Featured Pots cards (home carousel)
- **Abhi:** 4 fixed designs (`quiet-night`, `golden-courtyard`, `sarson-jodi`, `ember-handi`), `cardHTML` → `images[0]` Front view, `object-fit:contain` with 12% padding on ivory. Own-eyes: pot frame ka ~40–50% hi bharta hai, bahut khaali jagah.
- **Best:** **Main/clean — type sahi hai, scene bilkul nahi.** Sirf frame-fill sudharna hai (pot ~85% frame, marketplace main-image discipline).
- **Kyun:** Card par customer compare karta hai — 4 pots side by side, price, size. Scene yahan comparison tod dega: har pot alag roshni/background me hoga, rang aur size compare nahi hoga. Card ka kaam "ye design pasand hai kya" hai; "mere ghar me kaisa lagega" product page aur tiles ka kaam hai.
- **Listing-expert wajah / returns risk:** Thumbnail me pot pehchanna chahiye — abhi dark pots (Quiet Night) chhote frame me ghul jate hain. Frame-fill badhane se pehchan + click dono badhenge. Scene lagane se returns risk badhega (plant included impression) bina conversion fayde ke.
- **Priority: Baad me** (CSS padding/frame fix, image generation nahi).

### 7. Shop by kind (8 category cards)
- **Abhi:** Har category ka pehla product (catalogue order): handi-pots→Ember Handi, bottle-vases→Firozi Surahi, decor-vases→Haldi Pebble, sets-of-2→Sarson Jodi, painted-patterned→Lavender Dawn, ribbed-textured→Woven Dusk, black-gold→Quiet Night, matka-classic→Neel Matka. Photo 16/9 `cover`, `object-position:center 38%`. Own-eyes: Handi card me pot ka upar hissa kata, Matka card me neela pot aadha kata — crop galat hai.
- **Best:** **Main/clean representative pot** — keep type. Category card ek "namuna" hai; customer yahan kind pehchanta hai (handi shape, bottle shape, ribbed texture). Scene me shape ghul jayegi.
- **Kyun:** Faisla yahan "kis tarah ka pot chahiye" hai — shape/texture hi jawab hai, aur woh clean photo me sabse saaf dikhta hai.
- **Listing-expert wajah / returns risk:** Risk sirf crop ka hai — kata hua pot galat shape impression deta hai. Representative pot aisa chuno jiska Front view 16/9 crop me poora aaye, ya `object-position` per-category tune karo. Detail close-up (ribbed texture) yahan chal sakta hai lekin zaroori nahi.
- **Priority: Baad me** (crop/representative fix, generation nahi).

### 8. Shop by space (8-row text list)
- **Abhi:** Sirf text rows (name + ek line sub), koi photo nahi. Ye 4 photo tiles ke baad ka doosra, shaant route hai — teeno extra spaces (bedroom/shelf/dining/bathroom) yahi se milte hain.
- **Best:** **No image — keep.** Tiles pehle hi photo route hain; yahan photo dohraana duplication hoga (element-necessity rule).
- **Kyun:** Jo customer yahan tak aaya, woh list scan kar raha hai, kalpana nahi. Text list tez hai.
- **Priority: Nahi chahiye.**

### 9. Saver sets strip (Set of 3/4/5)
- **Abhi:** Ek panel, 3 rows. Har row me `photos.slice(0, n)` — yani set-eligible list ke **pehle 3, phir wahi 3 + 1, phir wahi 4 + 1** pots ke 56×70 thumbs. Own-eyes: teeno rows me wahi lavender/hearts pots dohr rahe hain.
- **Best:** **Main/clean thumbs — type sahi.** Lekin repetition misleading hai: customer ko lag sakta hai ki "Set of 3" matlab yahi 3 pots fixed hain, jabki asal me koi bhi 3 saver designs mix hote hain.
- **Kyun:** Yahan faisla paisa ka hai (₹1,199 vs 3×₹450). Photo ka kaam sirf "pots aise dikhte hain" ka ehsaas hai; asal chunav shelf-builder/shop me hota hai.
- **Listing-expert wajah / returns risk:** Fixed-set impression = galat expectation = return/complaint risk. Fix (baad me): har row me alag pots, ya thumbs hata kar sirf price rows — "mix any" copy pehle se hai, photo ko bhi wahi kehna chahiye. Ek "pack/set" composite (3 labelled pots ek shelf par, sahi relative size) bhavishya me chal sakta hai, lekin relative-size galti ka risk zyada hai (Set-of-3 incident yaad rakho) — bina PDF-match + checker ke kabhi nahi.
- **Priority: Baad me** (repetition fix; set composite abhi nahi).

### 10. Build your shelf
- **Abhi:** 5 dashed slots + CSS shelf board; neeche 12 set-eligible pots ka pool (`images[0]`, `cover` crop). Customer tap karke pots shelf par rakhta hai.
- **Best:** **Main/clean — keep.** Yahan shelf khud "scene" hai, aur customer apna scene khud banata hai — ye kalpana se bhi aage hai, interaction hai.
- **Kyun:** Faisla yahan combination ka hai ("ye 3 saath kaise lagenge"). Clean thumbs hi combine ho sakte hain; scene photos shelf par jodna namumkin hoga.
- **Listing-expert wajah / returns risk:** Ek risk: pool thumbs `cover` crop me katte hain aur slots me bhi — pot ki poori shape nahi dikhti. `contain` zyada sahi hoga (baad me, chhota CSS fix). Relative size slots me sab barabar dikhte hain — asal pots ke size alag hain; lekin neeche price math aur "size listing me" disclosure isey sambhalta hai. Scene generation yahan kabhi nahi.
- **Priority: Nahi chahiye** (image type ke hisaab se; crop fix alag chhota kaam hai).

### 11. Story — "From clay to your home"
- **Abhi:** `g-3031-1.webp` — p035 Mitti Matka (H8.5×D10, labelled) safed background par akela. Text mitti/kiln/checking ki baat karta hai, photo kuch nahi kehti. Own-eyes: ye section ki sabse kamzor image hai — ek plain pot, koi kahani nahi.
- **Best:** **Detail close-up** (mitti ki texture/finish, asal photo se crop) — is round me. Craft scene (haath, kaccha clay, bhatti) tabhi jab **asal photos** hon; generated "workshop" scene AI-look + jhoothi kahani dono ka risk hai.
- **Kyun:** Customer yahan bharosa khareedta hai — "ye asal mitti hai, machine ka plastic nahi". Texture close-up woh saboot hai jo plain full-pot photo nahi de sakti. Doosra option: p035 ka hi lived-in corner composite (desk/shelf — uske spaces bhi desk/shelf hain) taaki "clay to your home" ka doosra hissa ("your home") dikhe.
- **Scene brief (agar composite bane):** Pot = **p035 Mitti Matka H8.5×D10** (labelled, PDF-match). Scene: lakdi ki shelf/desk corner, paas me ek khuli kitaab aur steel ka glass (scale), subah ki khidki wali roshni, halki dhool. **Nahi:** koi doosra pot background me, saucer/stand, haath (jab tak asal photo na ho), kiln/workshop ka generated jhooth.
- **Listing-expert wajah / returns risk:** Story image listing nahi hai, isliye scene/detail dono chal sakte hain. Risk: generated craft scene se "handmade in our workshop" ka jhootha daava ban sakta hai — isliye detail close-up (asal photo) pehle, scene sirf ghar-corner wala.
- **Priority: Is round me zaroor** (tiles ke baad doosra number).

### 12. In real homes strip
- **Abhi:** Catalogue ke pehle 8 products jinme "In a home" photo hai — saare ke saare handi/surahi (Malai, Hariyali, Peach, Dapple Handi + 4 Surahi), kyunki strip catalogue order me banti hai, curation se nahi. Photos asal lifestyle hain (sofa, side table, plant) — own-eyes dekha, achhi hain. Upar pot-only line hai.
- **Best:** **Lifestyle — type pehle se sahi hai.** Sirf curation chahiye: alag-alag kinds/spaces ke pots, taaki har customer ko apna corner mile.
- **Kyun:** Ye section saboot hai — "asal gharon me asal pots". Customer yahan apne jaise ghar ko dhoondhta hai; 8 ek-jaise handi usey nahi milenge.
- **Listing-expert wajah / returns risk:** Saare 8 pots **unlabelled size** (21×14 / 21×11) wale hain — photo me size ka andaza galat lag sakta hai, lekin har tile product page par jaati hai jahan size printed hai, aur strip ke upar disclosure hai. Phir bhi curation me 2–3 labelled pots (p049/p001/p041 ke "In a home" photos maujood hain) ghusane se scale-bharosa badhega. **Generated scene yahan kabhi nahi** — section ka daava hi "real" hai; V2 composites ko yahan "real homes" kehkar lagana jhooth hoga.
- **Priority: Baad me** (curation only, generation nahi).

### 13. Product gallery (har product page)
- **Abhi:** Swiper gallery + thumbs + PhotoSwipe zoom. Har product ke paas 2–8 photos (Scale view hata kar): Front view sabke paas (88/88), "In a home" 71/88, "Balcony light" 63/88, "Another front view" 30, "Another angle" 22, "With its family" 18, "Styled corners" 12, **"In hand — true size" sirf 10/88**, "On a desk" 10. 13 products par `FIRST_EMPTY_PHOTO` override hai — khaali pot wali photo pehle aati hai (own-eyes: Morning Bird ki pehli photo khaali pot, phir plant wali, phir haath me pakda pot — bilkul sahi order). Size diagram alag block me hai (infographic, sirf printed size se).
- **Best:** **Ordered set — hero (main/clean, khaali pot) → lifestyle → scale-reference → detail close-up → family/set.** Structure pehle se isi disha me hai; gaps ye hain:
  1. **Scale-reference sabse bada gap hai** — 78/88 products ke paas haath-wali photo nahi. Size hi returns ki sabse badi wajah hoti hai. Nayi scale photos = asal photos (haath me pot), generation nahi — ya labelled pots ke liye roz-ki-cheez (steel glass/kitaab) ke saath composite, PDF-match ke saath.
  2. **Detail close-up label hi nahi hai** — design/finish ki close photo kisi product ke paas alag se nahi. Asal photo se crop karke ban sakti hai (generation nahi).
  3. Baaki 75 products ki pehli photo Front view hai jisme kuch me plant hai — `FIRST_EMPTY_PHOTO` wala usool (pehli photo = khaali pot) sab par lagu hona chahiye, taaki "plant included" impression pehli nazar me hi khatam ho.
- **Kyun:** Product page par customer ka faisla teen sawaalon ka hai: "design pasand hai?" (main), "mere ghar me kaisa lagega?" (lifestyle), "size sahi hai?" (scale + diagram). Photo order inhi teen sawaalon ka order hai.
- **Listing-expert wajah / returns risk:** Marketplace photo-order discipline yahi hai. Sabse bada returns risk size hai — isliye scale photo + size diagram dono. V2 tile composites ko gallery me **lifestyle slot** me rakha ja sakta hai (p049/p051/p001/p041 ke pages par), lekin pehli photo kabhi nahi — pehli photo main/clean hi rahegi, warna rang/size impression scene ki roshni se badal jayega.
- **Priority: Baad me** (yeh photography/curation ka kaam hai, is scene round ka nahi — lekin scale gap ko backlog me sabse upar rakho).

### 14. Shop grid cards
- **Abhi:** Wahi `cardHTML` main/clean photos, 88 cards. Own-eyes: kuch photos me pot ke saath patte/props hain (Hariyali Handi ke paas patte) — asal catalogue photos hain, theek hai.
- **Best:** **Main/clean — keep.** Grid comparison ki jagah hai (row 6 wala hi tark).
- **Priority: Nahi chahiye.**

### 15. Cart thumbs
- **Abhi:** 72×72 `images[0]` thumbs, naam + size + price ke saath. Own-eyes: saaf pehchan hoti hai.
- **Best:** **Main/clean — keep.** Cart me customer sirf confirm karta hai "yahi wala pot hai na" — pehchan hi kaam hai, kalpana nahi.
- **Listing-expert wajah:** Cart thumb = listing ki pehli photo se match hona chahiye; isliye gallery ki pehli photo aur cart thumb ek hi file honi chahiye (abhi hai — dono `images[0]`/override se aate hain; build round me ye match bana rahe, khaas taur par `FIRST_EMPTY_PHOTO` wale 13 par).
- **Priority: Nahi chahiye.**

### 16. Footer
- **Abhi:** Kiln-arch me AANGAN + tagline + chhota Saathi mascot. Koi product photo nahi.
- **Best:** **No product image — keep.** Footer bharosa/links ki jagah hai; pot photo yahan shor hoga.
- **Priority: Nahi chahiye.**

### 17. Pot Finder quiz tiles (audit me mila extra placement)
- **Abhi:** "Where will it sit?" ke 8 tiles — har space ke liye us space ka pehla product, uski Front view photo. Own-eyes: **Bedroom aur Desk dono par ek hi vase photo hai** (kyunki wahi product dono spaces me pehla mila) — customer ke liye confusing hai. Living Room tile par handi hai, Balcony par sets-of-2 ki jodi — photo space ko represent hi nahi karti.
- **Best:** **Lifestyle/scene per space** — 4 tile composites (balcony/desk/living/gifting) yahan seedha reuse hon. Baaki 4 spaces ke liye abhi labelled pots ki main/clean photos (scene baad me): Bedroom → **p052 Rose Veil H10×D11**, Dining → **p037 Olive Earth H10×D11**, Shelf → **p053 Sagar Rang H11.5×D12.5**. Bathroom ke liye sirf p005 Quiet Night hai jo **unlabelled** hai — uske liye scene mat banao; text-only tile ya main/clean photo rakho.
- **Kyun:** Finder ka pehla sawaal hi "kahan rakho ge" hai — jawab photo se milna chahiye, pot ke design se nahi. Customer apna corner pehchanta hai, pot baad me chunta hai.
- **Listing-expert wajah / returns risk:** Duplicate photo = galat space impression. Scene reuse se tiles aur finder ek hi bhasha bolenge (consistency = bharosa).
- **Priority: Is round me zaroor** (4 composites ready hote hi ye free me sudharta hai).

### 18. OG / social share image
- **Abhi:** `img/brand/og-image.jpg` — Saathi mascot + "AANGAN / Apna Aangan, Apni Mitti / Handmade terracotta pots" brand graphic.
- **Best:** **Brand art — keep.** Ye listing nahi, share-card hai.
- **Note:** Mascot apne locked asset me ek tray/saucer par khada hai — ye Saathi character hai, product nahi, isliye pot-only rule se takraav nahi. Lekin yehi mascot kabhi product scene me pot ki jagah nahi aayega.
- **Priority: Baad me** (koi change zaroori nahi).

### 19. About page photo
- **Abhi:** `g-3090a-1.webp` Ember Handi (unlabelled 21×14) main/clean photo.
- **Best:** Story section wali hi image (row 11) reuse — ek hi kahani, ek hi tasveer. Alag generation nahi.
- **Priority: Baad me.**

### 20. Empty states / reviews / newsletter / soak / finder band
- **Abhi:** Har jagah Saathi mascot (`idle.webp`, `water.webp`), koi product photo nahi.
- **Best:** **No product image — keep.** Ye sab bharosa/rehnumai ke pal hain; pot photo yahan bechne ki koshish lagegi.
- **Priority: Nahi chahiye.**

---

## Is round ka kaam (priority summary)

**Zaroor (scene round):**
1. 4 space tiles → V2 composites (balcony-fixed, desk, gifting ready; **living landscape regenerate** — portrait kamzor hai).
2. Pot Finder ke 4 space tiles → wahi composites reuse; baaki 4 spaces labelled main/clean (p052/p037/p053; bathroom text/main only).
3. Story section → detail close-up (asal photo crop) ya p035 lived-in composite.

**Baad me (generation nahi, curation/CSS):** Featured/shop card frame-fill (~85%), category crop fix, saver-strip repetition fix, homes-strip curation (labelled pots ghusao), gallery scale-photo gap (78/88) + detail close-ups + pehli-photo-khaali-pot usool sab par, shelf pool `contain` crop.

**Nahi chahiye:** Hero, shop-by-space list, shelf (type), shop grid, cart thumbs, footer, mascot spots — in sab par scene lagana nuksaan karega, fayda nahi.

## Labelled H/D pots (scene ke liye eligible — 24)

p002 Golden Courtyard H14×D16 · p042 Hari Phoolwari H9.5×D8.5 · p051 Night Mandala H9.5×D11.5 · p006 Sona Boond H11×D13 · p049 Morning Bird H11×D12 · p036 Neel Matka H8.5×D10 · p031 Boond Matka H8.5×D10 · p053 Sagar Rang H11.5×D12.5 · p004 Kala Jaali H12.5×D14 · p034 Doodh Matka H14×D16 · p033 Charcoal Hearth H9.5×D13 · p035 Mitti Matka H8.5×D10 · p003 Kala Chevron H9.5×D11 · p030 Badal Matka H9.5×D11.5 · p032 Chandi Matka H8.5×D10 · p043 Holi Rang H9.5×D12 · p038 Blue Courtyard H10×D11 · p001 Gold Leaf Night H10×D11 · p046 Make People Happy H10×D11 · p056 Village Evening H10×D11 · p041 Celebration Red H11×D13 · p052 Rose Veil H10×D11 · p037 Olive Earth H10×D11 · p050 Navy Courtyard H10×D11

Baaki 64 pots unlabelled hain (`SIZE-a×b`, direction PDF me nahi diya) — unke liye scene me size ka andaza kabhi nahi lagega; woh main/clean photos par hi rahenge jab tak PDF/label se H/D confirm na ho.

**PDF spot-check (is map ke liye kiya gaya):** Model 3042 H9.5×D11.5, 3044 H11×D12, 3053 H10×D11, 3058 H11×D13 — chaaron catalogue.json se match karte hain.

---
*Analysis only — koi code/image change nahi kiya gaya. Agla step (build) founder ke haan ke baad hi.*
