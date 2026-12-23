import java.util.*;
public class Main {
    static class Item {
        String text;
        int freq;
        int picks;
        int trans;
        Item(String text, int freq, int trans) {
            this.text = text;
            this.freq = freq;
            this.trans = trans;
            this.picks = 0;
        }
        int calc(int b) {
            return freq + picks * b + trans;
        }
    }
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        int p = in.nextInt();
        int t = in.nextInt();
        int q = in.nextInt();
        int k = in.nextInt();
        int b = in.nextInt();
        Map<String, Item> dict = new HashMap<>();
        Map<String, Integer> bi = new HashMap<>();
        Map<String, Integer> tri = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String s = in.next();
            int f = in.nextInt();
            dict.put(s, new Item(s, f, 0));
        }
        for (int i = 0; i < p; i++) {
            String c1 = in.next();
            String c2 = in.next();
            int val = in.nextInt();
            bi.put(c1 + c2, val);
        }
        for (int i = 0; i < t; i++) {
            String c1 = in.next();
            String c2 = in.next();
            String c3 = in.next();
            int val = in.nextInt();
            tri.put(c1 + c2 + c3, val);
        }
        for (Item it : dict.values()) {
            String s = it.text;
            int sum = 0;
            for (int i = 0; i < s.length() - 1; i++) {
                String sub2 = s.substring(i, i + 2);
                sum += bi.getOrDefault(sub2, 0);
            }
            for (int i = 0; i < s.length() - 2; i++) {
                String sub3 = s.substring(i, i + 3);
                sum += tri.getOrDefault(sub3, 0);
            }
            it.trans = sum;
        }
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < q; i++) {
            String cmd = in.next();
            if (cmd.equals("SELECT")) {
                String target = in.next();
                dict.get(target).picks++;
            } else if (cmd.equals("TYPE")) {
                String pre = in.next();
                List<Item> list = new ArrayList<>();
                for (Item it : dict.values()) {
                    if (it.text.startsWith(pre)) {
                        list.add(it);
                    }
                }
                if (list.isEmpty()) {
                    out.append(0).append('\n');
                    continue;
                }
                list.sort((x, y) -> {
                    int sx = x.calc(b);
                    int sy = y.calc(b);
                    if (sx != sy) {
                        return Integer.compare(sy, sx);
                    }
                    return x.text.compareTo(y.text);
                });
                out.append(list.size()).append('\n');
                int lim = Math.min(k, list.size());
                for (int j = 0; j < lim; j++) {
                    Item it = list.get(j);
                    out.append(it.text).append(' ').append(it.calc(b)).append('\n');
                }
            }
        }
        if (out.length() > 0 && out.charAt(out.length() - 1) == '\n') {
            out.setLength(out.length() - 1);
        }
        System.out.print(out.toString());
        in.close();
    }
}
