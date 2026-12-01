#!/bin/bash
# Deploys the McNeill budget reminder service. Run from Google Cloud Shell:
#   cd ~/mb && git pull -q && bash functions/deploy.sh
set -e
cd "$(dirname "$0")"
P=mcneill-budget; R=australia-southeast1
gcloud config set project $P >/dev/null 2>&1
PN=$(gcloud projects describe $P --format='value(projectNumber)')
SA=$PN-compute@developer.gserviceaccount.com
echo "== permissions"
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=roles/cloudbuild.builds.builder --condition=None -q >/dev/null || true
echo "== deploying notify (hourly job)"
gcloud functions deploy notify --gen2 --runtime=nodejs24 --region=$R --source=. --entry-point=notify --trigger-http --no-allow-unauthenticated --memory=256Mi --timeout=120s --service-account=$SA --quiet >/dev/null
echo "== deploying notifytest (Send a test button)"
gcloud functions deploy notifytest --gen2 --runtime=nodejs24 --region=$R --source=. --entry-point=notifytest --trigger-http --allow-unauthenticated --memory=256Mi --service-account=$SA --quiet >/dev/null
URL=$(gcloud functions describe notify --gen2 --region=$R --format='value(serviceConfig.uri)')
gcloud run services add-iam-policy-binding notify --region=$R --member=serviceAccount:$SA --role=roles/run.invoker --quiet >/dev/null
echo "== every-15-minutes schedule"
if gcloud scheduler jobs describe mcneill-notify --location=$R >/dev/null 2>&1; then
  gcloud scheduler jobs update http mcneill-notify --location=$R --schedule="*/15 * * * *" --time-zone="Australia/Adelaide" --uri="$URL" --http-method=GET --oidc-service-account-email=$SA --oidc-token-audience="$URL" --quiet >/dev/null
else
  gcloud scheduler jobs create http mcneill-notify --location=$R --schedule="*/15 * * * *" --time-zone="Australia/Adelaide" --uri="$URL" --http-method=GET --oidc-service-account-email=$SA --oidc-token-audience="$URL" --quiet >/dev/null
fi
echo "== test run"
gcloud scheduler jobs run mcneill-notify --location=$R --quiet && sleep 15
gcloud functions logs read notify --gen2 --region=$R --limit=5 2>/dev/null | tail -5 || true
echo "ALL_DONE"
