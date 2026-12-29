package org.amplilocal.app;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.os.Handler;
import android.os.Looper;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.LinkedBlockingQueue;

/** Liaison série Bluetooth classique, en secours si la basse consommation échoue. */
final class ClassicLink implements Link {
    private static final UUID SERIAL = UUID.fromString("00001101-0000-1000-8000-00805f9b34fb");
    private static final int CHANNEL = 2; // canal indiqué par la documentation du protocole
    private static final byte[] STOP = new byte[0];

    private final BluetoothDevice device;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final LinkedBlockingQueue<byte[]> outgoing = new LinkedBlockingQueue<byte[]>();

    private volatile BluetoothSocket socket;
    private volatile boolean closed;

    ClassicLink(BluetoothDevice device, Listener listener) {
        this.device = device;
        this.listener = listener;
    }

    @Override
    public void open() {
        new Thread("ampli-lecture") {
            @Override
            public void run() {
                connectThenRead();
            }
        }.start();
    }

    private void connectThenRead() {
        BluetoothSocket s = null;
        for (int way = 0; way < 3 && s == null && !closed; way++) {
            s = tryConnect(way);
        }
        if (s == null) {
            lost("Connexion impossible. Vérifiez que l’ampli est appairé dans les réglages Bluetooth du téléphone.");
            return;
        }
        if (closed) {
            quietClose(s);
            return;
        }
        final BluetoothSocket open = s;
        new Thread("ampli-envoi") {
            @Override
            public void run() {
                writeLoop(open);
            }
        }.start();
        post(new Runnable() {
            @Override
            public void run() {
                listener.onReady();
            }
        });
        readLoop(open);
    }

    private BluetoothSocket tryConnect(int way) {
        BluetoothSocket s = null;
        try {
            if (way == 0) {
                s = device.createRfcommSocketToServiceRecord(SERIAL);
            } else if (way == 1) {
                s = device.createInsecureRfcommSocketToServiceRecord(SERIAL);
            } else {
                s = (BluetoothSocket) device.getClass().getMethod("createRfcommSocket", int.class).invoke(device, CHANNEL);
            }
            socket = s;
            s.connect();
            log("serial: connected, method " + way);
            return s;
        } catch (Exception e) {
            log("serial: method " + way + ", " + e);
            quietClose(s);
            return null;
        }
    }

    private void readLoop(BluetoothSocket s) {
        byte[] buffer = new byte[1024];
        try {
            InputStream in = s.getInputStream();
            while (!closed) {
                int n = in.read(buffer);
                if (n < 0) break;
                final byte[] copy = Arrays.copyOf(buffer, n);
                post(new Runnable() {
                    @Override
                    public void run() {
                        listener.onData(copy);
                    }
                });
            }
        } catch (IOException e) {
            if (!closed) log("serial: " + e);
        }
        lost("La connexion avec l’ampli a été perdue.");
    }

    private void writeLoop(BluetoothSocket s) {
        try {
            OutputStream out = s.getOutputStream();
            while (!closed) {
                byte[] block = outgoing.take();
                if (block == STOP) return;
                out.write(block);
                out.flush();
            }
        } catch (IOException e) {
            if (!closed) log("serial: sending, " + e);
            quietClose(s); // débloque la lecture, qui annonce la perte
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public void write(byte[] block) {
        if (!closed) outgoing.add(block);
    }

    @Override
    public void close() {
        closed = true;
        outgoing.clear();
        outgoing.add(STOP);
        quietClose(socket);
    }

    private static void quietClose(BluetoothSocket s) {
        if (s == null) return;
        try {
            s.close();
        } catch (IOException ignored) {
            // déjà fermée
        }
    }

    private void lost(final String message) {
        post(new Runnable() {
            @Override
            public void run() {
                close();
                listener.onLost(message);
            }
        });
    }

    private void log(final String text) {
        post(new Runnable() {
            @Override
            public void run() {
                listener.onLog(text);
            }
        });
    }

    /** Plus rien n'est transmis une fois la liaison fermée. */
    private void post(final Runnable r) {
        main.post(new Runnable() {
            @Override
            public void run() {
                if (!closed) r.run();
            }
        });
    }
}
