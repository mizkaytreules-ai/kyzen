package app.kyzen.movil;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Barras.class);
        registerPlugin(Biometria.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
