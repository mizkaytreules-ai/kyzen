package app.kyzen.movil;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricManager.Authenticators;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Abre un perfil con el bloqueo del teléfono: huella, rostro o, si no hay, su PIN o patrón. */
@CapacitorPlugin(name = "Biometria")
public class Biometria extends Plugin {

    private static final int ACEPTA = Authenticators.BIOMETRIC_WEAK | Authenticators.DEVICE_CREDENTIAL;

    @PluginMethod
    public void disponible(PluginCall call) {
        JSObject r = new JSObject();
        r.put("disponible", BiometricManager.from(getContext()).canAuthenticate(ACEPTA) == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(r);
    }

    @PluginMethod
    public void pedir(PluginCall call) {
        BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
            .setTitle(call.getString("titulo", "KYZEN"))
            .setAllowedAuthenticators(ACEPTA)
            .setConfirmationRequired(false)
            .build();
        getActivity().runOnUiThread(() ->
            new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult resultado) {
                    call.resolve();
                }

                @Override
                public void onAuthenticationError(int codigo, @NonNull CharSequence mensaje) {
                    boolean cancelo = codigo == BiometricPrompt.ERROR_USER_CANCELED || codigo == BiometricPrompt.ERROR_NEGATIVE_BUTTON || codigo == BiometricPrompt.ERROR_CANCELED;
                    call.reject(cancelo ? "Se canceló. Inténtalo otra vez." : mensaje.toString());
                }
            }).authenticate(info)
        );
    }
}
