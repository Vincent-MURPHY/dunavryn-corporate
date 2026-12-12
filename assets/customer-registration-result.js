"use strict";

window.dunavrynRegistrationResult = (result, french) => {
  const pending = result.status === "pending_approval";
  const approved = result.status === "approved";
  let message;
  if (approved) {
    message = french
      ? "Votre organisation est déjà enregistrée et approuvée. Vous pouvez accéder à votre espace d'administration client."
      : "Your organisation is already registered and approved. You can sign in to customer administration.";
  } else if (result.status === "provisioning") {
    message = french
      ? "Votre demande a été validée. Nous préparons votre accès au portail client."
      : "Your request has been approved. We are setting up your customer portal access.";
  } else if (result.status === "licence_expired") {
    message = french ? "Votre licence client a expiré. Contactez DUNAVRYN pour la renouveler."
      : "Your customer licence has expired. Contact DUNAVRYN to renew it.";
  } else if (result.status === "access_suspended" || result.status === "access_revoked") {
    message = french ? "Votre accès client est indisponible. Contactez DUNAVRYN."
      : "Your customer access is unavailable. Contact DUNAVRYN.";
  } else if (pending && result.existing_registration === true) {
    message = french
      ? "Votre organisation est déjà enregistrée. Votre demande est en attente de validation."
      : "Your organisation is already registered. Your request is awaiting approval.";
  } else if (pending) {
    message = french
      ? "Votre adresse e-mail a été vérifiée. Votre demande d'inscription est en attente de validation."
      : "Your email has been verified. Your registration is awaiting approval.";
  } else {
    message = french
      ? "Votre adresse e-mail a été vérifiée. Contactez DUNAVRYN pour connaître la suite de votre demande."
      : "Your email has been verified. Contact DUNAVRYN about your registration.";
  }
  return {message, pending, approved};
};
