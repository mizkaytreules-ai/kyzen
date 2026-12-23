package app.kyzen.movil;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pinta el fondo de la ventana con el del tema: con un WebView anterior al 140 es lo que se ve tras las barras del sistema. */
@CapacitorPlugin(name = "Barras")
public class Barras extends Plugin {

    @PluginMethod
    public void fondo(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("Color inválido");
            return;
        }
        getActivity().runOnUiThread(() -> {
            getActivity().getWindow().setBackgroundDrawable(new ColorDrawable(color));
            call.resolve();
        });
    }
}
