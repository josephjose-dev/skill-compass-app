# ADR-0008: Nearby colleges, with the student's location worked out on the phone and never stored

- Status: Accepted (owner, 2026-10-13, grilling session after the first school demo).
- Date: 2026-10-13

Teachers at the first school demo said students would trust the result more if the matched Course were available close by. So each top-3 Course now lists **Nearby colleges** (any college, BVM included), ordered by distance.

**Location** comes from the phone's own location service, through a "Find colleges near me" button. Distances are computed in the browser, and the coordinates are **never sent to our server, stored, or passed to Google**. If the student says no, or the phone can't tell, they pick their district. We chose this over saving each School's location in advance because we only learn which schools we will visit on the day of the trip. A pre-saved location also could not reflect "near my home" when a student takes the quiz at home. GPS stays on the device because many users are minors (W5), and nothing else in the quiz identifies them.

**Nearby colleges are added, not swapped in.** Every top-3 Course keeps its existing verified "Colleges to explore" list of well-known colleges, because many students prefer a well-known college to a nearby one they haven't heard of (owner, 2026-10-13). Nearby colleges appear as a second list under it. Calling a college "top" or "ranked" requires an official source such as NIRF.

**Location never changes which Courses are in the top 3.** It only orders and labels the colleges under each Course. When a student asks to study near home, the list puts the nearest colleges first. BVM is listed only when it is genuinely near and offers the Course, and it uses the same card as any other college. This is the independent justification P1 requires. The BVM Spotlight stays off in School mode.

**Data.** The college list is built from official university lists (Calicut, MG University, then Kerala, Kannur, KTU and KUHS), pinned with OpenStreetMap (ODbL attribution), and every record carries a `source` and a `verifiedOn` date (P2). It starts with Kottayam, Palakkad and Idukki and their neighbouring districts, then covers all of Kerala. A Course with no listed Kerala college falls back to the existing verified all-India links, and an uncovered Course shows "not yet listed" rather than a guess.

## Considered options
- A pre-saved School location: rejected, because schools are known only on the day.
- Device GPS sent to the server: rejected under W5. Precise location of a minor is personal data, even without a name.
- Proximity re-ranking the Courses: rejected under P2. A close college must not pull a student away from the Course that fits them.
