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

function createEmptyTrackingForm() {
  return {
    nim: "",
    nama: "",
    ekspedisi: "",
    paketKode: "",
    tanggalKirim: "",
    total: 0
  };
}

new Vue({
  el: "#app",
  data: {
    loading: true,
    loadError: "",
    pengirimanList: [],
    paket: [],
    trackingMap: {},
    form: createEmptyTrackingForm(),
    formErrors: [],
    successMessage: ""
  },
  computed: {
    selectedPackage: function() {
      var self = this;
      return this.paket.find(function(item) {
        return item.kode === self.form.paketKode;
      }) || null;
    },
    trackingList: function() {
      var self = this;

      return Object.keys(this.trackingMap)
        .map(function(noDo) {
          var item = cloneData(self.trackingMap[noDo]);
          item.noDo = noDo;
          item.paketDetail = self.paket.find(function(paketItem) {
            return paketItem.kode === item.paket;
          }) || null;
          return item;
        })
        .sort(function(a, b) {
          return b.noDo.localeCompare(a.noDo, "id");
        });
    },
    nextDONumber: function() {
      var year = String(new Date().getFullYear());
      var maxSequence = 0;

      Object.keys(this.trackingMap).forEach(function(noDo) {
        var match = noDo.match(/^DO(\d{4})-(\d+)$/);

        if (!match || match[1] !== year) {
          return;
        }

        maxSequence = Math.max(maxSequence, Number(match[2]));
      });

      return "DO" + year + "-" + String(maxSequence + 1).padStart(4, "0");
    }
  },
  watch: {
    "form.paketKode": function(value) {
      var paket = this.paket.find(function(item) {
        return item.kode === value;
      });

      this.form.total = paket ? paket.harga : 0;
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
          self.pengirimanList = cloneData(data.pengirimanList || []);
          self.paket = cloneData(data.paket || []);
          self.trackingMap = cloneData(data.tracking || {});
          self.useToday();
        })
        .catch(function(error) {
          self.loadError = error.message;
        })
        .finally(function() {
          self.loading = false;
        });
    },
    useToday: function() {
      var now = new Date();
      var year = now.getFullYear();
      var month = String(now.getMonth() + 1).padStart(2, "0");
      var day = String(now.getDate()).padStart(2, "0");

      this.form.tanggalKirim = year + "-" + month + "-" + day;
    },
    formatDateTime: function(date) {
      var year = date.getFullYear();
      var month = String(date.getMonth() + 1).padStart(2, "0");
      var day = String(date.getDate()).padStart(2, "0");
      var hours = String(date.getHours()).padStart(2, "0");
      var minutes = String(date.getMinutes()).padStart(2, "0");
      var seconds = String(date.getSeconds()).padStart(2, "0");

      return year + "-" + month + "-" + day + " " + hours + ":" + minutes + ":" + seconds;
    },
    formatRupiah: function(value) {
      return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0
      }).format(Number(value) || 0);
    },
    validateForm: function() {
      var errors = [];

      if (!this.form.nim) {
        errors.push("NIM wajib diisi.");
      }

      if (this.form.nim && !/^\d{6,15}$/.test(this.form.nim)) {
        errors.push("NIM harus berupa angka 6 sampai 15 digit.");
      }

      if (!this.form.nama) {
        errors.push("Nama wajib diisi.");
      }

      if (!this.form.ekspedisi) {
        errors.push("Ekspedisi wajib dipilih.");
      }

      if (!this.form.paketKode) {
        errors.push("Paket bahan ajar wajib dipilih.");
      }

      if (!this.form.tanggalKirim) {
        errors.push("Tanggal kirim wajib diisi.");
      }

      return errors;
    },
    resetForm: function() {
      this.form = createEmptyTrackingForm();
      this.formErrors = [];
      this.successMessage = "";
      this.useToday();
    },
    addTracking: function() {
      var paket = this.selectedPackage;
      var errors = this.validateForm();

      this.formErrors = errors;
      this.successMessage = "";

      if (errors.length) {
        return;
      }

      var noDo = this.nextDONumber;
      var now = new Date();

      this.$set(this.trackingMap, noDo, {
        nim: this.form.nim,
        nama: this.form.nama,
        status: "Diproses",
        ekspedisi: this.form.ekspedisi,
        tanggalKirim: this.form.tanggalKirim,
        paket: this.form.paketKode,
        total: paket ? paket.harga : 0,
        perjalanan: [
          {
            waktu: this.formatDateTime(now),
            keterangan: "Delivery order dibuat dan menunggu pickup ekspedisi"
          }
        ]
      });

      this.resetForm();
      this.successMessage = "Data tracking baru berhasil ditambahkan dengan nomor " + noDo + ".";
    },
    statusClass: function(status) {
      if (status === "Dalam Perjalanan") {
        return "status-menipis";
      }

      if (status === "Diterima") {
        return "status-aman";
      }

      return "status-menipis";
    }
  }
});
