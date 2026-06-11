function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadDummyData() {
  return fetch("dataBahanAjar.js")
    .then(function(response) {
      if (!response.ok) {
        throw new Error("Gagal membaca file dummy data.");
      }
      return response.text();
    })
    .then(function(scriptContent) {
      var capturedData = null;

      function Vue(options) {
        capturedData = options.data;
      }

      new Function("Vue", scriptContent)(Vue);

      if (!capturedData) {
        throw new Error("Format data dummy tidak terbaca.");
      }

      return cloneData(capturedData);
    });
}

function createEmptyStockForm() {
  return {
    kode: "",
    judul: "",
    kategori: "",
    upbjj: "",
    lokasiRak: "",
    harga: 0,
    qty: 0,
    safety: 0,
    catatanHTML: ""
  };
}

new Vue({
  el: "#app",
  data: {
    loading: true,
    loadError: "",
    upbjjList: [],
    kategoriList: [],
    stok: [],
    filters: {
      upbjj: "",
      kategori: "",
      reorderMode: "",
      sortBy: "judul",
      sortDir: "asc"
    },
    newItem: createEmptyStockForm(),
    editTarget: null,
    editForm: createEmptyStockForm(),
    addErrors: [],
    editErrors: [],
    addSuccess: "",
    editSuccess: ""
  },
  computed: {
    kategoriOptions: function() {
      var self = this;
      var sumber = this.stok.filter(function(item) {
        return item.upbjj === self.filters.upbjj;
      });

      return Array.from(new Set(sumber.map(function(item) {
        return item.kategori;
      }))).sort();
    },
    filteredStock: function() {
      var hasil = this.stok.filter(this.matchFilters);
      var self = this;

      hasil.sort(function(a, b) {
        var compareValue = 0;

        if (self.filters.sortBy === "judul") {
          compareValue = a.judul.localeCompare(b.judul, "id");
        } else if (self.filters.sortBy === "qty") {
          compareValue = self.toNumber(a.qty) - self.toNumber(b.qty);
        } else {
          compareValue = self.toNumber(a.harga) - self.toNumber(b.harga);
        }

        return self.filters.sortDir === "asc" ? compareValue : compareValue * -1;
      });

      return hasil;
    },
    reorderCount: function() {
      var self = this;
      return this.stok.filter(function(item) {
        return self.isReorderNeeded(item);
      }).length;
    }
  },
  watch: {
    "filters.upbjj": function() {
      this.filters.kategori = "";
    },
    "newItem.qty": function(value) {
      if (value < 0) {
        this.newItem.qty = 0;
      }
    },
    "newItem.safety": function(value) {
      if (value < 0) {
        this.newItem.safety = 0;
      }
    },
    "editForm.qty": function(value) {
      if (value < 0) {
        this.editForm.qty = 0;
      }
    },
    "editForm.safety": function(value) {
      if (value < 0) {
        this.editForm.safety = 0;
      }
    }
  },
  created: function() {
    this.init();
  },
  methods: {
    init: function() {
      var self = this;

      loadDummyData()
        .then(function(data) {
          self.upbjjList = cloneData(data.upbjjList || []);
          self.kategoriList = cloneData(data.kategoriList || []);
          self.stok = cloneData(data.stok || []);
        })
        .catch(function(error) {
          self.loadError = error.message;
        })
        .finally(function() {
          self.loading = false;
        });
    },
    toNumber: function(value) {
      var angka = Number(value);
      return Number.isFinite(angka) ? angka : 0;
    },
    isLowStock: function(item) {
      var qty = this.toNumber(item.qty);
      var safety = this.toNumber(item.safety);
      return qty > 0 && qty < safety;
    },
    isReorderNeeded: function(item) {
      return this.toNumber(item.qty) === 0 || this.isLowStock(item);
    },
    matchFilters: function(item) {
      if (this.filters.upbjj && item.upbjj !== this.filters.upbjj) {
        return false;
      }

      if (this.filters.kategori && item.kategori !== this.filters.kategori) {
        return false;
      }

      if (this.filters.reorderMode === "warning" && !this.isLowStock(item)) {
        return false;
      }

      if (this.filters.reorderMode === "empty" && this.toNumber(item.qty) !== 0) {
        return false;
      }

      return true;
    },
    stockStatus: function(item) {
      var qty = this.toNumber(item.qty);
      var safety = this.toNumber(item.safety);

      if (qty === 0) {
        return "Kosong";
      }

      if (qty < safety) {
        return "Menipis";
      }

      return "Aman";
    },
    statusIcon: function(item) {
      var status = this.stockStatus(item);

      if (status === "Kosong") {
        return "[X]";
      }

      if (status === "Menipis") {
        return "[!]";
      }

      return "[OK]";
    },
    statusClass: function(item) {
      var status = this.stockStatus(item);

      if (status === "Kosong") {
        return "status-kosong";
      }

      if (status === "Menipis") {
        return "status-menipis";
      }

      return "status-aman";
    },
    resetFilters: function() {
      this.filters = {
        upbjj: "",
        kategori: "",
        reorderMode: "",
        sortBy: "judul",
        sortDir: "asc"
      };
    },
    validateStockForm: function(form, currentKode) {
      var errors = [];

      if (!form.kode) {
        errors.push("Kode mata kuliah wajib diisi.");
      }

      if (!form.judul) {
        errors.push("Judul mata kuliah wajib diisi.");
      }

      if (!form.kategori) {
        errors.push("Kategori mata kuliah wajib dipilih.");
      }

      if (!form.upbjj) {
        errors.push("UT Daerah wajib dipilih.");
      }

      if (!form.lokasiRak) {
        errors.push("Lokasi rak wajib diisi.");
      }

      if (this.toNumber(form.harga) <= 0) {
        errors.push("Harga harus lebih besar dari 0.");
      }

      if (this.toNumber(form.qty) < 0) {
        errors.push("Qty tidak boleh negatif.");
      }

      if (this.toNumber(form.safety) < 0) {
        errors.push("Safety stock tidak boleh negatif.");
      }

      var duplicate = this.stok.some(function(item) {
        if (currentKode && item.kode === currentKode) {
          return false;
        }

        return item.kode.toLowerCase() === String(form.kode).toLowerCase();
      });

      if (duplicate) {
        errors.push("Kode mata kuliah sudah digunakan.");
      }

      if (!String(form.catatanHTML || "").trim()) {
        errors.push("Catatan HTML wajib diisi.");
      }

      return errors.filter(function(item, index) {
        return errors.indexOf(item) === index;
      });
    },
    resetNewItem: function() {
      this.newItem = createEmptyStockForm();
      this.addErrors = [];
      this.addSuccess = "";
    },
    addStock: function() {
      var payload = cloneData(this.newItem);
      var errors = this.validateStockForm(payload, "");

      this.addErrors = errors;
      this.addSuccess = "";

      if (errors.length) {
        return;
      }

      payload.harga = this.toNumber(payload.harga);
      payload.qty = this.toNumber(payload.qty);
      payload.safety = this.toNumber(payload.safety);

      this.stok.push(payload);
      this.resetNewItem();
      this.addSuccess = "Data bahan ajar baru berhasil ditambahkan.";
    },
    startEdit: function(item) {
      this.editTarget = item.kode;
      this.editForm = cloneData(item);
      this.editErrors = [];
      this.editSuccess = "";
    },
    cancelEdit: function() {
      this.editTarget = null;
      this.editForm = createEmptyStockForm();
      this.editErrors = [];
      this.editSuccess = "";
    },
    updateStock: function() {
      var self = this;
      var payload = cloneData(this.editForm);
      var errors = this.validateStockForm(payload, this.editTarget);

      this.editErrors = errors;
      this.editSuccess = "";

      if (errors.length) {
        return;
      }

      var index = this.stok.findIndex(function(item) {
        return item.kode === self.editTarget;
      });

      if (index === -1) {
        this.editErrors = ["Data stok yang akan diedit tidak ditemukan."];
        return;
      }

      payload.harga = this.toNumber(payload.harga);
      payload.qty = this.toNumber(payload.qty);
      payload.safety = this.toNumber(payload.safety);

      this.$set(this.stok, index, payload);
      this.editTarget = payload.kode;
      this.editSuccess = "Perubahan data stok berhasil disimpan.";
    }
  }
});
