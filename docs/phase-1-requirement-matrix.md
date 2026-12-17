# Phase 1 client requirements audit

## Repository baseline

- Checked-out branch at audit: main.
- Local HEAD: c7d334ae4f9089b307ce59e38a2c83c794a4a040.
- GitHub origin/main at audit: the same commit.
- The working tree already contained uncommitted payment, enquiry, wishlist, checkout, test, README, environment-example and footer changes. Those changes were preserved and are outside this phase.
- Public pages use the _site layout, PageHeader and shared site primitives. Admin routes have a separate layout.
- The existing /about route was a Coming soon page. No policy routes existed.
- The footer had inert Client Services and legal labels; the previous working-tree change also replaced a nonfunctional newsletter form with a coming-soon message.
- The catalogue model and mock catalogue list gold and platinum metals; no 925 silver products or silver collection are present. The Admin product form accepts a free-text metal, so the owner can add silver products there.
- The site has per-route title, description and Open Graph metadata, but no canonical-origin setting.

## Requirement-to-implementation matrix

| Requirement                                                | Existing state                                                        | Phase 1 handling                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| About Us at /about-us                                      | Missing; /about was Coming soon                                       | Implemented as a responsive page using the supplied copy and layout reference. Shared public brand chrome and static page metadata now use Atharava. The page stays noindex until silver products and remaining policy information are ready.                                             |
| About navigation, sections and anchors                     | Missing                                                               | Implemented with in-page links for history, people, collections, assurances, FAQs, policies and contact.                                                                                                                                                                                  |
| About SEO and structured data                              | Route metadata pattern exists; no canonical-origin configuration      | Unique metadata and organization/FAQ structured data are added. Canonical metadata is emitted only when a valid public-site origin is configured. Review drafts are noindex until approval.                                                                                               |
| Historical and founder photography                         | No client photography supplied                                        | No historical or founder images are fabricated. The page uses styled, accessible image fallbacks.                                                                                                                                                                                         |
| Twelve individual store policies                           | Missing                                                               | Implemented under /policies/$slug with distinct titles, content, related-policy navigation and a shared accessible layout. Unconfirmed values are omitted and client-review details are documented separately.                                                                            |
| Policy footer links                                        | Missing; labels were inert                                            | Footer links now point to all twelve policy routes.                                                                                                                                                                                                                                       |
| 925 silver catalogue support                               | No silver products; Admin metal input is free text                    | Added 925 Sterling Silver to public metal filters and linked the About silver collection to that filter. Product records remain for the owner to add through Admin.                                                                                                                       |
| Client-specific facts and legal details                    | Source files contain unresolved values and optional Suggested clauses | No bracketed placeholders are rendered. Optional suggestions are not made binding. Each policy is visibly marked as a review draft and noindex until its details are approved.                                                                                                            |
| Existing public, CMS, Admin, payment and data architecture | Present                                                               | Public static brand names and metadata use Atharava. No schema/migration, payment, authentication, Admin architecture, CMS, storage or database changes were made in this phase. Existing CMS records may still contain Élan and should be updated through the current CMS when approved. |

## Source conflicts and review notes

- The user confirmed that the public brand should be Atharava Jewels and the new pages should describe 925 sterling silver. Static public chrome and metadata were changed accordingly.
- Current product records are gold/platinum and contain no silver SKUs. The owner intends to add approved silver products through Admin; no product details were invented.
- The About copy describes both silver and gold, while the policy document describes a 925 sterling-silver store. Confirm the complete assortment and how the policy applies to it.
- Existing database-backed homepage/CMS records may still contain Élan. This phase does not modify stored CMS content.
- The HTML reference contains placeholder canonical/social-image/logo URLs and founder biographies. Those placeholders are not emitted as page content or metadata.

## Publication state

The About and policy pages are review drafts. They carry a visible review notice and noindex,nofollow metadata until the remaining catalogue, client and legal details are supplied. Do not remove that state or publish the pages as final terms before completing the client confirmations in client-confirmations.md.

No database changes were made.
