"use strict";

window.dunavrynRegistrationResult = (result, french) => {
  const pending = result.status === "pending_approval";
  const approved = result.status === "approved";
  let message;
  if (approved) {
    message = french
      ? "Votre organisation est déjà enregistrée et approuvée. Vous pouvez accéder à votre espace d'administration client."
      : "Your organisation is already registered and approved. You can sign in to customer administration.";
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
