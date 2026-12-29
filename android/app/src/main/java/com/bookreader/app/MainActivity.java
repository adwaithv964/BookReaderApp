package com.bookreader.app;

import android.os.Bundle;
import com.bookreader.app.saf.BookDocumentPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BookDocumentPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
