# Publishing checklist

Nothing has been published or submitted. Boxes are ticked only for what has been done and checked.

## Decisions only you can make

- [ ] **Name.** "My Meet" next to Google Meet may be read as a Google product. Google's brand rules generally ask for the form "… for Google Meet™" and no Google trademark in your own name. Decide before submitting, because a rejection or later rename is costly. The name is in `extension/src/manifest.json`, `extension/src/shared/constants.ts` and `website/src/site.config.ts`.
- [ ] **Contact** address for users, in `website/src/site.config.ts`. The stores also require a verified developer email.
- [ ] **Website address**, set as `SITE_URL` when building. The stores need a public link to the privacy policy.
- [ ] **Copyright name**, `owner` in `website/src/site.config.ts`.
- [ ] Read `PRIVACY_POLICY.md` and `website/content/terms.md` yourself, ideally with someone who knows the law where you are. They describe the software accurately but are not legal advice.

## Must be done before submitting

- [ ] Every check in `docs/MANUAL_TESTING.md`, in real Google Meet calls. **Not done.**
- [ ] The Edge part of those checks. Automated tests pass in real Edge with a simulated Meet page; a real call is **not done**.
- [ ] `npm audit` shows nothing serious in shipped packages
- [ ] Raise the version in `extension/package.json` for every later upload

## Ready

- [x] Manifest V3, no remote code, only permissions that are used
- [x] Agreement asked for before any capture
- [x] Packages for both stores: `npm run package` creates `extension/dist/my-meet-chrome-1.0.0.zip` and `my-meet-edge-1.0.0.zip`
- [x] Icons, five screenshots, two promo images
- [x] Descriptions, permission explanations and data disclosures in `store/LISTING.md`
- [x] Privacy policy and documentation pages on the website

## Chrome Web Store

1. Register at the [developer dashboard](https://chrome.google.com/webstore/devconsole) (one-time fee) and turn on two-step verification.
2. Upload the Chrome package, then fill in the forms from `store/LISTING.md`.
3. Add the privacy policy link and set visibility. "Unlisted" or "Trusted testers" is a sensible first step.
4. For reviewers, explain that they need a Meet call with a second person and must open the chat panel.
5. Submit. Review time varies, and access to personal communications can lead to closer review.

## Microsoft Edge Add-ons

1. Register at [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge).
2. Upload the Edge package and use the same texts.

## Afterwards

- [ ] Put the store links in `site.config.ts` under `stores`. "Get the Extension" then leads to the store.
- [ ] Watch for reports that capture stopped. Google can change the Meet page without notice.
