# Kerala university programme → Course mapping

Verified on 2026-10-13 against the current `catalog.js` (28 Course ids). Nearby colleges never alter Course rankings. These are national degree types, not claims that each campus offers a catalog subtitle or every specialisation. Generic B.Com variants map to `bcom`; no ordinary B.Com is relabelled `fintech`. B.Sc Computer Science is not BCA. Chemistry, Botany and Zoology are not the Physics/Mathematics Course. B.Voc Fashion Technology is not B.Des Fashion, and B.Voc Sports Nutrition & Physiotherapy is not BPT. Unmapped programmes stay unlisted for Course matching.

## Decisions still requiring owner confirmation

The current mapping retains separate B.A Economics and B.A Public Administration (including Economics with Foreign Trade / Voc. Insurance) as `civilservices`, although that Course is titled “B.A Economics & Public Administration”. This is a broad degree-family match, not evidence that a college runs the combined title. **Owner question:** approve that breadth, or require the combined Programme? No owner decision is implied by this fix. The same limitation applies to non-finance B.Com variants under `bcom` (“B.Com Corporate Finance & Taxation”). The Nearby UI must display the actual `programmes` labels and avoid presenting the catalog subtitle as the campus's offering. Its UI ticket should resolve the wording before students see it. Animation with Graphic Design alone is now unmapped to VFX.

## MG University — Kottayam, Idukki and neighbours

Source: [official affiliated-college directory](https://www.mgu.ac.in/affiliated-colleges/). Every individual profile URL and its complete undergraduate programme list are recorded in the district audit JSON files under `handoffs/evidence/issue-47-*`. University spelling is preserved, including historical Model labels. Postgraduate programmes are out of scope.

| University programme name | Course id | Decision |
|---|---|---|
| B.A Animation & Graphic Design | — | Unmapped — graphic design alone does not establish VFX |
| B.A Animation & Visual Effects | `vfx` | Same undergraduate degree type |
| B.A Arabic (Voc. Translation) | — | Unmapped — no matching catalog degree |
| B.A Audiography & Digital Editing | — | Unmapped — no matching catalog degree |
| B.A Communicative English | — | Unmapped — no matching catalog degree |
| B.A Communicative English (3 Main) | — | Unmapped — no matching catalog degree |
| B.A Communicative English (Double Main) | — | Unmapped — no matching catalog degree |
| B.A Communicative English (Triple Main) | — | Unmapped — no matching catalog degree |
| B.A Corporate Economics | `civilservices` | Same undergraduate degree type |
| B.A Economics | `civilservices` | Same undergraduate degree type |
| B.A Economics Model I | `civilservices` | Same undergraduate degree type |
| B.A Economics Model II (Voc. Foreign Trade) | `civilservices` | Same undergraduate degree type |
| B.A Economics Model II (Voc. Insurance) | `civilservices` | Same undergraduate degree type |
| B.A English | — | Unmapped — no matching catalog degree |
| B.A English (Communication & Journalism) (Triple Main) | — | Unmapped — no matching catalog degree |
| B.A English (Voc.) | — | Unmapped — no matching catalog degree |
| B.A English Language & Literature | — | Unmapped — no matching catalog degree |
| B.A English Model I | — | Unmapped — no matching catalog degree |
| B.A English Model I (Language & Literature) | — | Unmapped — no matching catalog degree |
| B.A English Model I Language & Literature | — | Unmapped — no matching catalog degree |
| B.A English Model I Language & Literature (Administrative Assistant) | — | Unmapped — no matching catalog degree |
| B.A English Model I Language & LiteratureI (Voc. Journalism) | — | Unmapped — no matching catalog degree |
| B.A English Model II (TELC) | — | Unmapped — no matching catalog degree |
| B.A English Model II (Voc. Administrative Assistant) | — | Unmapped — no matching catalog degree |
| B.A English Model II (Voc. Copy Editor) | — | Unmapped — no matching catalog degree |
| B.A English Model II (Voc. TELC) | — | Unmapped — no matching catalog degree |
| B.A English Model II (Voc.) | — | Unmapped — no matching catalog degree |
| B.A English Model II Language & Literature (Voc. Active English) | — | Unmapped — no matching catalog degree |
| B.A English Model II Language & Literature (Voc. Journalism) | — | Unmapped — no matching catalog degree |
| B.A English Model III Language & Communication Studies | — | Unmapped — no matching catalog degree |
| B.A English Model III Literature & Communication Studies (Double Main) | — | Unmapped — no matching catalog degree |
| B.A English Model III Literature, Communication & Journalism (Triple Main) | — | Unmapped — no matching catalog degree |
| B.A Hindi | — | Unmapped — no matching catalog degree |
| B.A Hindi Model I | — | Unmapped — no matching catalog degree |
| B.A History | — | Unmapped — no matching catalog degree |
| B.A History Model II (Voc. Archeology & Museology) | — | Unmapped — no matching catalog degree |
| B.A History Model II (Voc. Communication & Publishing Science) | — | Unmapped — no matching catalog degree |
| B.A History Model II (Voc. Forestry & Environmental History) | — | Unmapped — no matching catalog degree |
| B.A LLB | `law` | Same undergraduate degree type |
| B.A LLB (5 Year) | `law` | Same undergraduate degree type |
| B.A Malayalam | — | Unmapped — no matching catalog degree |
| B.A Malayalam Model I Language & Literature | — | Unmapped — no matching catalog degree |
| B.A Malayalam Model II (Voc. Copy Editing) | — | Unmapped — no matching catalog degree |
| B.A Malayalam Model II Language & Literature (Voc. Copy Writing) | — | Unmapped — no matching catalog degree |
| B.A Mass Communication & Journalism | — | Unmapped — no matching catalog degree |
| B.A Multimedia | — | Unmapped — no matching catalog degree |
| B.A Museology & Archaeology | — | Unmapped — no matching catalog degree |
| B.A Philosophy | — | Unmapped — no matching catalog degree |
| B.A Politics | — | Unmapped — no matching catalog degree |
| B.A Politics Model II (Voc.) | — | Unmapped — no matching catalog degree |
| B.A Psychology | `psych` | Same undergraduate degree type |
| B.A Sociology | — | Unmapped — no matching catalog degree |
| B.A Tamil | — | Unmapped — no matching catalog degree |
| B.A Visual Arts | — | Unmapped — no matching catalog degree |
| B.A Visual Arts (interior design) | — | Unmapped — no matching catalog degree |
| B.A Visual Communication | `vc` | Same undergraduate degree type |
| B.Com. | `bcom` | Same undergraduate degree type |
| B.Com. (Co-Operation) | `bcom` | Same undergraduate degree type |
| B.Com. (Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. (Finance & Taxation) | `bcom` | Same undergraduate degree type |
| B.Com. (Office Management & Secretarial Practice) | `bcom` | Same undergraduate degree type |
| B.Com. (Taxation) | `bcom` | Same undergraduate degree type |
| B.Com. (Travel & Tourism) | `bcom` | Same undergraduate degree type |
| B.Com. (Voc. Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. LLB (5 Year) | — | Unmapped — no matching catalog degree |
| B.Com. LLB (Hons) | — | Unmapped — no matching catalog degree |
| B.Com. Model I | `bcom` | Same undergraduate degree type |
| B.Com. Model I (Co-operation) | `bcom` | Same undergraduate degree type |
| B.Com. Model I (Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. Model I (Finance & Taxation) | `bcom` | Same undergraduate degree type |
| B.Com. Model I (Marketing) | `bcom` | Same undergraduate degree type |
| B.Com. Model I (Taxation) | `bcom` | Same undergraduate degree type |
| B.Com. Model I (Travel & Tourism) | `bcom` | Same undergraduate degree type |
| B.Com. Model II | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Finance & Taxation) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Logistics Management) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Voc. Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Voc. Finance & Taxation) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Voc. Marketing) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Voc. Travel & Tourism) | `bcom` | Same undergraduate degree type |
| B.Com. Model II (Voc.) | `bcom` | Same undergraduate degree type |
| B.Com. Model III (Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. Model III (Office Management & Secretarial Practice) | `bcom` | Same undergraduate degree type |
| B.Com. Model III (Voc. Computer Applications) | `bcom` | Same undergraduate degree type |
| B.Com. Model III (Voc. Taxation) | `bcom` | Same undergraduate degree type |
| B.Ed. | — | Unmapped — no matching catalog degree |
| B.Ed. (Intellectual Disability) | — | Unmapped — no matching catalog degree |
| B.LiSc. | — | Unmapped — no matching catalog degree |
| B.P.Ed. | — | Unmapped — no matching catalog degree |
| B.Sc Biotechnology & Botany | `biotech` | Same undergraduate degree type |
| B.Sc Biotechnology & Botany (Double main) | `biotech` | Same undergraduate degree type |
| B.Sc Hotel Management & Culinary Arts | — | Unmapped — no matching catalog degree |
| B.Sc Mathematics Model I | `puresci` | Same undergraduate degree type |
| B.Sc Mathematics Model II (Voc. Computer Science) | `puresci` | Same undergraduate degree type |
| B.Sc Physics Model II (Voc. Computer Applications) | `puresci` | Same undergraduate degree type |
| B.Sc. Biotechnology | `biotech` | Same undergraduate degree type |
| B.Sc. Botany | — | Unmapped — no matching catalog degree |
| B.Sc. Botany & Biotechnology Model III (Double Main) | — | Unmapped — no matching catalog degree |
| B.Sc. Botany Model II (Voc. Environmental Monitoring & Management) | — | Unmapped — no matching catalog degree |
| B.Sc. Botany Model II (Voc. Food Microbiology) | — | Unmapped — no matching catalog degree |
| B.Sc. Botany Model II (Voc. Horticulture & Nursery Management) | — | Unmapped — no matching catalog degree |
| B.Sc. Botany Model II (Voc. Plant Biotechnology) | — | Unmapped — no matching catalog degree |
| B.Sc. Chemistry | — | Unmapped — no matching catalog degree |
| B.Sc. Chemistry Model I | — | Unmapped — no matching catalog degree |
| B.Sc. Chemistry Model II (Voc. Industrial Chemistry) | — | Unmapped — no matching catalog degree |
| B.Sc. Chemistry Model II (Voc.) | — | Unmapped — no matching catalog degree |
| B.Sc. Clinical Nutrition & Dietetics | `nutr` | Same undergraduate degree type |
| B.Sc. Computer Applications (3 main) | — | Unmapped — no matching catalog degree |
| B.Sc. Computer Science | — | Unmapped — no matching catalog degree |
| B.Sc. Cyber Forensic | `cyber` | Same undergraduate degree type |
| B.Sc. Electronics | — | Unmapped — no matching catalog degree |
| B.Sc. Electronics Equipment Maintenance | — | Unmapped — no matching catalog degree |
| B.Sc. Electronics Model I | — | Unmapped — no matching catalog degree |
| B.Sc. Family & Community Science | — | Unmapped — no matching catalog degree |
| B.Sc. Food Science & Quality Control | — | Unmapped — no matching catalog degree |
| B.Sc. Food Technology & Quality Assurance | — | Unmapped — no matching catalog degree |
| B.Sc. Geology | — | Unmapped — no matching catalog degree |
| B.Sc. Geology & Water Management | — | Unmapped — no matching catalog degree |
| B.Sc. Geology Model I | — | Unmapped — no matching catalog degree |
| B.Sc. Home Science (Family & Community Science) | — | Unmapped — no matching catalog degree |
| B.Sc. Industrial Microbiology & Zoology | — | Unmapped — no matching catalog degree |
| B.Sc. Mathematics | `puresci` | Same undergraduate degree type |
| B.Sc. Mathematics Model II (Voc. Computer Science) | `puresci` | Same undergraduate degree type |
| B.Sc. Microbiology | — | Unmapped — no matching catalog degree |
| B.Sc. Nursing | `nursing` | Same undergraduate degree type |
| B.Sc. Petrochemicals | — | Unmapped — no matching catalog degree |
| B.Sc. Physics | `puresci` | Same undergraduate degree type |
| B.Sc. Physics Model I | `puresci` | Same undergraduate degree type |
| B.Sc. Physics Model II (Applied Electronics) | `puresci` | Same undergraduate degree type |
| B.Sc. Physics Model II (Voc. Computer Applications) | `puresci` | Same undergraduate degree type |
| B.Sc. Physics Model II (Voc.) | `puresci` | Same undergraduate degree type |
| B.Sc. Psychology | `psych` | Same undergraduate degree type |
| B.Sc. Psychology Model I | `psych` | Same undergraduate degree type |
| B.Sc. Recreation, Leisure & Sports Studies (UGC Innovative Programme) | — | Unmapped — no matching catalog degree |
| B.Sc. Statistics Model I | `stats` | Same undergraduate degree type |
| B.Sc. Zoology | — | Unmapped — no matching catalog degree |
| B.Sc. Zoology & Industrial Microbiology (Double Main) | — | Unmapped — no matching catalog degree |
| B.Sc. Zoology Model II (Voc. Aqua culture) | — | Unmapped — no matching catalog degree |
| B.Sc. Zoology Model II (Voc. Food Microbiology) | — | Unmapped — no matching catalog degree |
| B.Sc. Zoology Model II (Voc.) | — | Unmapped — no matching catalog degree |
| B.Voc. Fashion Technology | — | Unmapped — no matching catalog degree |
| B.Voc. Food Processing Technology | — | Unmapped — no matching catalog degree |
| B.Voc. Marketing Management & Information Technology | — | Unmapped — no matching catalog degree |
| B.Voc. Renewable Energy Management | — | Unmapped — no matching catalog degree |
| B.Voc. Retail Management & Information Technology | — | Unmapped — no matching catalog degree |
| B.Voc. Sports Nutrition & Physiotherapy | — | Unmapped — no matching catalog degree |
| B.Voc. Sustainable Agriculture | — | Unmapped — no matching catalog degree |
| BBA | `bba` | Same undergraduate degree type |
| BBA LLB (Hons) (5 Year) | `law` | Same undergraduate degree type |
| BBM | — | Unmapped — no matching catalog degree |
| BCA | `bca` | Same undergraduate degree type |
| BFA Visual Arts | — | Unmapped — no matching catalog degree |
| BHM | `bhm` | Same undergraduate degree type |
| BPES | — | Unmapped — no matching catalog degree |
| BSW | `bsw` | Same undergraduate degree type |
| BTS | — | Unmapped — no matching catalog degree |
| BTTM | — | Unmapped — no matching catalog degree |
| Bachelor of Architecture | `barch` | Same undergraduate degree type |
| Bachelor of Coaching in Sports & Games | — | Unmapped — no matching catalog degree |
| Bachelor of Fashion Technology | — | Unmapped — no matching catalog degree |

## Calicut University — Palakkad and neighbours

Re-extraction uses `pypdf` layout text as `{ page, text }` objects passed to `extractCalicutColleges` in `scripts/extract-calicut-colleges.js`. Its seat-code match is case-insensitive. The round-1 extraction audit records every changed row across all 86 Palakkad entries; PDF pages 73–74 were also rendered and inspected.

Source: [List of programmes in affiliated colleges 2025–26](https://cdc.uoc.ac.in/images/Courses_and_Colleges_2025-2026.pdf), Palakkad section pages 64–82; selected Malappuram and Thrissur neighbours on pages 32–34 and 83–84; [university publication notice](https://cdc.uoc.ac.in/index.php/notices/214-list-of-programmes-in-affiliated-colleges-2025-26). Programme labels below come from the PDF, not inferred from a college name. Duplicate rows/batches collapse into one Course id per college. BA Economics/Public Administration map to `civilservices`; Economics with Foreign Trade / Voc. Insurance are currently included in the same broad `civilservices` mapping; they do not establish a combined Economics and Public Administration Programme. A hotel-management B.Sc is left unmapped because `bhm` is BHM, not a claim of equivalence.

| University programme name | Course id | Decision |
|---|---|---|
| B Com COOPERATION | `bcom` | Same undergraduate degree type |
| B Com FINANCE | `bcom` | Same undergraduate degree type |
| B Sc CHEMISTRY | — | Unmapped — no matching catalog degree |
| B Sc MATHEMATICS | `puresci` | Same undergraduate degree type |
| B Sc PHYSICS | `puresci` | Same undergraduate degree type |
| B.A ECONOMICS | `civilservices` | Same undergraduate degree type |
| B.A ENGLISH LANGUAGE          AND LITERATURE | — | Unmapped — no matching catalog degree |
| B.A ENGLISH LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| B.A HISTORY | — | Unmapped — no matching catalog degree |
| B.A JOURNALISM AND COMMUNICATION | — | Unmapped — no matching catalog degree |
| B.A JOURNALISM AND MASS C0MMUNICATION | — | Unmapped — no matching catalog degree |
| B.Arch | `barch` | Same undergraduate degree type |
| B.COM COOPERATION HONOURS | `bcom` | Same undergraduate degree type |
| B.COM HONOURS(FINANCE) | `bcom` | Same undergraduate degree type |
| B.Com BANKING AND INSURANCE | `bcom` | Same undergraduate degree type |
| B.Com CO-OPERATION | `bcom` | Same undergraduate degree type |
| B.Com COMPUTER APPLICATION | `bcom` | Same undergraduate degree type |
| B.Com COMPUTER APPLICATION (addl batch) | `bcom` | Same undergraduate degree type |
| B.Com COOPERATION | `bcom` | Same undergraduate degree type |
| B.Com Co-operation | `bcom` | Same undergraduate degree type |
| B.Com FINANCE | `bcom` | Same undergraduate degree type |
| B.Com FINANCE ( Addl Batch) | `bcom` | Same undergraduate degree type |
| B.Com FINANCE (Additional batch) | `bcom` | Same undergraduate degree type |
| B.Com FINANCE HONOURS | `bcom` | Same undergraduate degree type |
| B.Com HONORS | `bcom` | Same undergraduate degree type |
| B.Com TAXATION | `bcom` | Same undergraduate degree type |
| B.Com TRAVEL AND TOURISM | `bcom` | Same undergraduate degree type |
| B.Ed | — | Unmapped — no matching catalog degree |
| B.SC PSYCHOLOGY HONOURS | `psych` | Same undergraduate degree type |
| B.Sc  PSYCHOLOGY | `psych` | Same undergraduate degree type |
| B.Sc BIOTECHNOLOGY | `biotech` | Same undergraduate degree type |
| B.Sc BOTANY | — | Unmapped — no matching catalog degree |
| B.Sc CHEMISTRY | — | Unmapped — no matching catalog degree |
| B.Sc COMPUTER SCIENCE | — | Unmapped — no matching catalog degree |
| B.Sc COSTUME AND FASHION DESIGNING | — | Unmapped — no matching catalog degree |
| B.Sc ELECTRONICS | — | Unmapped — no matching catalog degree |
| B.Sc ENVIRONMENT & WATER MANAGEMENT | — | Unmapped — no matching catalog degree |
| B.Sc FOOD TECHNOLOGY | — | Unmapped — no matching catalog degree |
| B.Sc GEOGRAPHY | — | Unmapped — no matching catalog degree |
| B.Sc GEOLOGY | — | Unmapped — no matching catalog degree |
| B.Sc HOTEL MANAGEMENT & CATERING | — | Unmapped — no matching catalog degree |
| B.Sc HOTEL MANAGEMENT & CATERING SCIENCE | — | Unmapped — no matching catalog degree |
| B.Sc HOTEL MANAGEMENT & CULINARY ARTS | — | Unmapped — no matching catalog degree |
| B.Sc INDUSTRIAL CHEMISTRY | — | Unmapped — no matching catalog degree |
| B.Sc INFORMATION TECHNOLOGY | — | Unmapped — no matching catalog degree |
| B.Sc INSTRUMENTATION | — | Unmapped — no matching catalog degree |
| B.Sc MATHEMATICS | `puresci` | Same undergraduate degree type |
| B.Sc MICROBIOLOGY | — | Unmapped — no matching catalog degree |
| B.Sc PHYSICS | `puresci` | Same undergraduate degree type |
| B.Sc PSYCHOLOGY | `psych` | Same undergraduate degree type |
| B.Sc Psychology | `psych` | Same undergraduate degree type |
| B.Sc ZOOLOGY | — | Unmapped — no matching catalog degree |
| BA ADVERTISEMENT & SALES MANAGEMENT | — | Unmapped — no matching catalog degree |
| BA AFZAL-UL-ULAMA In ARABIC | — | Unmapped — no matching catalog degree |
| BA AFZAL-UL-ULAMA in ARABIC | — | Unmapped — no matching catalog degree |
| BA ARABIC AND ISLAMIC HISTORY (DOUBLE | — | Unmapped — no matching catalog degree |
| BA ARABIC AND ISLAMIC HISTORY DOUBLE MAIN | — | Unmapped — no matching catalog degree |
| BA ARABIC LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| BA ECONOMICS | `civilservices` | Same undergraduate degree type |
| BA ECONOMICS WITH FOREIGN TRADE | `civilservices` | Same undergraduate degree type |
| BA ENGLISH AND HISTORY DOUBLE MAIN | — | Unmapped — no matching catalog degree |
| BA ENGLISH LANGUAGE & LITERATURE | — | Unmapped — no matching catalog degree |
| BA ENGLISH LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| BA FUNCTIONAL ENGLISH | — | Unmapped — no matching catalog degree |
| BA GRAPHIC DESIGN AND ANIMATION | — | Unmapped — graphic design alone does not establish VFX |
| BA HINDI LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| BA HISTORY | — | Unmapped — no matching catalog degree |
| BA JOURNALISM AND MASS COMMUNICATION | — | Unmapped — no matching catalog degree |
| BA KATHAKALI HONOURS | — | Unmapped — no matching catalog degree |
| BA MALAYALAM LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| BA MOHINIYATTAM HONOURS | — | Unmapped — no matching catalog degree |
| BA MRIDANGAM | — | Unmapped — no matching catalog degree |
| BA MUSIC | — | Unmapped — no matching catalog degree |
| BA MUSIC HONOURS | — | Unmapped — no matching catalog degree |
| BA PHILOSOPHY | — | Unmapped — no matching catalog degree |
| BA POLITICAL SCIENCE | — | Unmapped — no matching catalog degree |
| BA PUBLIC ADMINISTRATION | `civilservices` | Same undergraduate degree type |
| BA SANSKRIT SAHITHYA HONOURS | — | Unmapped — no matching catalog degree |
| BA SANSKRIT SAHITYA | — | Unmapped — no matching catalog degree |
| BA SOCIOLOGY | — | Unmapped — no matching catalog degree |
| BA SOCIOLOGY HONOURS | — | Unmapped — no matching catalog degree |
| BA TAMIL LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| BA TAMIL WITH HISTORY AND ECONOMICS | — | Unmapped — no matching catalog degree |
| BA TRAVEL AND TOURISM MANAGEMENT | — | Unmapped — no matching catalog degree |
| BA VEENA | — | Unmapped — no matching catalog degree |
| BA VIOLIN | — | Unmapped — no matching catalog degree |
| BACHELOR OF BUSINESS ADMINISTRATION | `bba` | Same undergraduate degree type |
| BACHELOR OF BUSINESS ADMINISTRATION (FINANCE) | `bba` | Same undergraduate degree type |
| BACHELOR OF BUSINESS ADMINISTRATION HRM | `bba` | Same undergraduate degree type |
| BACHELOR OF BUSINESS ADMINISTRATION- | `bba` | Same undergraduate degree type |
| BACHELOR OF BUSINESS ADMINISTRATION-HRM | `bba` | Same undergraduate degree type |
| BACHELOR OF COMPUTER APPLICATION | `bca` | Same undergraduate degree type |
| BACHELOR OF COMPUTER APPLICATION ( Addl) | `bca` | Same undergraduate degree type |
| BACHELOR OF SOCIAL WORK | `bsw` | Same undergraduate degree type |
| BBA | `bba` | Same undergraduate degree type |
| BBA FINANCE | `bba` | Same undergraduate degree type |
| BBA HOBOURS (SPECIALIZATION FINANCE) | `bba` | Same undergraduate degree type |
| BBA HONOURS (SPECIALIZATION MARKETING) | `bba` | Same undergraduate degree type |
| BBA LLB | `law` | Same undergraduate degree type |
| BBA LLB Hons | `law` | Same undergraduate degree type |
| BCA | `bca` | Same undergraduate degree type |
| BCA ADDITIONAL BATCH | `bca` | Same undergraduate degree type |
| BCA HONOURS | `bca` | Same undergraduate degree type |
| BSc CHEMISTRY | — | Unmapped — no matching catalog degree |
| BSc COMPUTER SCIENCE | — | Unmapped — no matching catalog degree |
| BSc FOOD TECHNOLOGY | — | Unmapped — no matching catalog degree |
| BSc PSYCHOLOGY | `psych` | Same undergraduate degree type |
| BSc STATISTICS | `stats` | Same undergraduate degree type |
| BACHELOR OF FINE ARTS | — | Unmapped — no matching catalog degree |
| BACHELOR OF FINE ARTS (ART HISTORY AND | — | Unmapped — no matching catalog degree |
| B.Sc APPLIED PHYSICS | `puresci` | Same undergraduate degree type |
| B.Sc POLYMER CHEMISTRY | — | Unmapped — no matching catalog degree |
| BACHELOR OF TRAVEL AND TOURISM | — | Unmapped — no matching catalog degree |
| B.Sc STATISTICS | `stats` | Same undergraduate degree type |
| B.Com  FINANCE | `bcom` | Same undergraduate degree type |
| BA ISLAMIC HISTORY | — | Unmapped — no matching catalog degree |
| BA URDU LANGUAGE AND LITERATURE | — | Unmapped — no matching catalog degree |
| BA URDU with CA & Multilingual DTP | — | Unmapped — no matching catalog degree |
| BACHELOR OF TOURISM AND HOTEL | — | Unmapped — no matching catalog degree |
| B.Com FINANCE HONOURS (Additional batch) | `bcom` | Same undergraduate degree type |
| B.Com Finance | `bcom` | Same undergraduate degree type |

## Location and coverage rules

The JSON wrapper is { `attribution`, `colleges` }. `programmes` preserves source labels and `geocoding` preserves the chosen OSM object URL and display name. `coordPrecision` is required: `building` means OSM matched the campus itself (including named college points/polygons); `locality` means only its address village/town was matched. Locality distances are approximate and must be labelled accordingly by the Nearby UI. No coordinate was interpolated or invented.

| District | Included | Building | Locality | Source census / remaining gaps |
|---|---:|---:|---:|---|
| Kottayam | 59 | 25 | 34 | 86 MG entries; all 60 mappable entries retained, 59 here + 1 in Alappuzha |
| Idukki | 14 | 14 | 0 | 45 MG entries; 14/40 mappable retained; 26 geocoding gaps deferred |
| Palakkad | 15 | 15 | 0 | 86 PDF entries re-extracted; 15/62 mappable retained; 47 geocoding gaps deferred |
| Ernakulam | 3 | 3 | 0 | First 10 MG entries; partial |
| Alappuzha | 1 | 0 | 1 | Fr. Porukara from MG Kottayam census; original 2-entry neighbour sample still deferred |
| Pathanamthitta | 1 | 1 | 0 | First 10 MG entries; partial |
| Thrissur | 2 | 2 | 0 | First 6 PDF entries; partial |
| Malappuram | 2 | 2 | 0 | First 6 PDF entries; partial |

Kottayam was completed and validated first in fix round 1. There are **zero geocoding drops among its 60 mapped source entries**. Fr. Porukara's MG district classification disagrees with its Champakulam address; its OSM locality is in Alappuzha, where we list it. The other 26 entries have no catalog Course mapping; this is complete coverage of this source's mapped entries, not all universities or every discipline. Idukki, Palakkad and neighbours remain partial follow-up work; every excluded entry is named in the district audits and status note.

Node fetch was used for official university profiles and OSM requests. Nominatim structured searches used address/locality, Kerala/India and the county; they were sequential with 1.2 seconds between requests and User-Agent `SkillCompassCollegeDataset/1.0 (educational university-directory verification)`. When a village was absent, an address town was used; header localities such as Kangazha and Kanakappalam were taken from the same MG profile. All exact OSM coordinates are retained without adjustment. Kerala boundary is OSM relation 2018151, pinned in `data/kerala-boundary.json` for the validator only; keep it out of the student bundle. Both JSON datasets retain ODbL attribution.

`officialUrl` is the college's own website as listed by its university profile, with HTTPS normalization; when absent or invalid it is `null`. The future Nearby UI must fall back to `source`. BVM uses `https://bvmcollege.com/` with the same record shape as every other college. Shared parent websites (the two Nursing Education campuses use sme.edu.in) are valid; duplicates are rejected by normalized name/address or website plus identical provenance. Website listing provenance is in `issue-47-round1-websites.json`; normalization does not promise an old site is still reachable. The three stand-alone architecture/law colleges retain their own sites.

Displayed addresses remove the source's “KottayaModel” corruption and parenthesized admission-year cruft; raw addresses remain in the audits. Identical generic college names carry their locality. `programmesAsOf` is `2025-26` for Calicut (the PDF's academic year), and the inspection date for the undated current MG directory. This is not confirmation of 2026-27 or 2027 admissions.

Calicut funding comes from mapped Programme rows: S/s = self-financing; A at a Government college = government, otherwise aided; multiple categories = `mixed` (MES Kalladi). For MG, the college-level aided label is omitted because it does not prove uniform funding of its mapped Programmes; Government / Unaided labels are retained where that category is clear. Raw college funding remains in source/audit provenance. UI fee claims require Programme-level confirmation.

Validator checks include required precision, null-or-HTTPS official URLs, documented Programme-to-Course equality, unknown record keys, real non-future verification dates, duplicate campuses, and the Kerala polygon. Owner legal question: does the public derived OSM database require ODbL share-alike distribution, and where should student-facing attribution appear? No legal conclusion is assumed. The MG BVM profile may be stale (BBA appears in the pinned college snapshot but not MG's table); no unsourced BBA was added.
