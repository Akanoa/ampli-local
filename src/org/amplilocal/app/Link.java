package org.amplilocal.app;

/** Une liaison avec l'ampli. Toutes les méthodes s'appellent depuis le fil principal. */
interface Link {
    void open();

    void write(byte[] block);

    void close();

    /** Les réponses arrivent aussi sur le fil principal. */
    interface Listener {
        void onReady();

        void onData(byte[] bytes);

        void onLost(String message);

        void onLog(String text);
    }
}
